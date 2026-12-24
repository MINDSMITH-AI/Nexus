import { Inject, Injectable } from "@nestjs/common";
import {
  TRANSACTION_RUNNER,
  type TransactionRunner,
} from "../../../shared/application/transaction-runner.js";
import { CLOCK, type Clock } from "../../../shared/domain/clock.js";
import { conflict, notFound } from "../../../shared/domain/errors.js";
import { actorOf, authorize, type CallContext } from "../../../shared/domain/principal.js";
import {
  complete,
  decide,
  expire,
  requestApproval,
  type Approval,
  type ApprovalStatus,
  type Decision,
  type RiskTier,
} from "../domain/approval.js";
import {
  APPROVAL_REPOSITORY,
  AUDIT_LOG,
  CONTROLS_REPOSITORY,
  type ApprovalRepository,
  type AuditLog,
  type ControlsRepository,
} from "../domain/ports.js";

const SYSTEM = "system:governance";

export type RequestApprovalInput = {
  readonly workspaceId: string;
  readonly projectId: string;
  readonly subjectType: string;
  readonly subjectId: string;
  readonly riskTier: RiskTier;
  readonly action: Readonly<Record<string, unknown>>;
  readonly ttlMs: number;
  readonly correlationId: string;
};

/** Public API for other contexts: ask for approval of one exact action. Asking again for it returns the same one. */
@Injectable()
export class RequestApprovalUseCase {
  constructor(
    @Inject(APPROVAL_REPOSITORY) private readonly approvals: ApprovalRepository,
    @Inject(AUDIT_LOG) private readonly audit: AuditLog,
    @Inject(TRANSACTION_RUNNER) private readonly tx: TransactionRunner,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  execute(input: RequestApprovalInput): Promise<Approval> {
    const draft = requestApproval(input, input.ttlMs, this.clock.now());
    return this.tx.run(async () => {
      const { approval, created } = await this.approvals.insertIfAbsent(draft);
      if (created)
        await this.audit.record({
          workspaceId: input.workspaceId,
          actor: SYSTEM,
          action: "approval.request",
          resourceType: "approval",
          resourceId: approval.id,
          correlationId: input.correlationId,
          metadata: {
            riskTier: input.riskTier,
            subjectType: input.subjectType,
            actionHash: approval.actionHash,
          },
        });
      return approval;
    });
  }
}

@Injectable()
export class ListApprovalsUseCase {
  constructor(@Inject(APPROVAL_REPOSITORY) private readonly approvals: ApprovalRepository) {}

  execute(ctx: CallContext, status?: ApprovalStatus): Promise<Approval[]> {
    authorize(ctx.principal, "governance.read");
    return this.approvals.list(ctx.principal.workspaceId, status);
  }
}

@Injectable()
export class DecideApprovalUseCase {
  constructor(
    @Inject(APPROVAL_REPOSITORY) private readonly approvals: ApprovalRepository,
    @Inject(CONTROLS_REPOSITORY) private readonly controls: ControlsRepository,
    @Inject(AUDIT_LOG) private readonly audit: AuditLog,
    @Inject(TRANSACTION_RUNNER) private readonly tx: TransactionRunner,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async execute(
    ctx: CallContext,
    input: { approvalId: string; decision: Decision; actionHash: string },
  ): Promise<Approval> {
    authorize(ctx.principal, "approval.decide");
    const { workspaceId } = ctx.principal;
    const actor = actorOf(ctx.principal);
    const outcome = await this.tx.run(async () => {
      // Lock order everywhere: the controls row first, then the approval.
      const controls = await this.controls.lockShared(workspaceId);
      const current = await this.approvals.findForUpdate(workspaceId, input.approvalId);
      if (!current) throw notFound("Approval");
      // R3 and R4 are the tech lead's (or an admin's) to decide, either way.
      if (current.riskTier === "R3" || current.riskTier === "R4")
        authorize(ctx.principal, "approval.decide.high_risk");
      const result = decide(current, {
        decision: input.decision,
        actionHash: input.actionHash,
        actor,
        now: this.clock.now(),
        stopped: controls.emergencyStopEngaged,
      });
      await this.approvals.save(result.approval);
      await this.audit.record({
        workspaceId,
        actor,
        action: result.expired ? "approval.expire" : `approval.${input.decision}`,
        resourceType: "approval",
        resourceId: current.id,
        correlationId: ctx.correlationId,
        outcome: !result.expired && input.decision === "deny" ? "DENIED" : "SUCCEEDED",
        metadata: { actionHash: input.actionHash, decision: input.decision },
      });
      return result;
    });
    // The expiry is committed above; only then is the caller told. Throwing inside the transaction would undo it.
    if (outcome.expired) throw conflict("This approval expired; ask for it again");
    return outcome.approval;
  }
}

/** Public API for the context that did the approved thing: record what happened, once. */
@Injectable()
export class CompleteApprovalUseCase {
  constructor(
    @Inject(APPROVAL_REPOSITORY) private readonly approvals: ApprovalRepository,
    @Inject(AUDIT_LOG) private readonly audit: AuditLog,
    @Inject(TRANSACTION_RUNNER) private readonly tx: TransactionRunner,
  ) {}

  execute(input: {
    workspaceId: string;
    approvalId: string;
    outcome: { ok: true; result: Record<string, unknown> } | { ok: false; error: string };
    correlationId: string;
  }): Promise<Approval> {
    return this.tx.run(async () => {
      const current = await this.approvals.findForUpdate(input.workspaceId, input.approvalId);
      if (!current) throw notFound("Approval");
      const next = complete(current, input.outcome);
      await this.approvals.save(next);
      await this.audit.record({
        workspaceId: input.workspaceId,
        actor: SYSTEM,
        action: input.outcome.ok ? "approval.execute" : "approval.fail",
        resourceType: "approval",
        resourceId: current.id,
        correlationId: input.correlationId,
        outcome: input.outcome.ok ? "SUCCEEDED" : "FAILED",
      });
      return next;
    });
  }
}

/** The sweep (called on a timer by the worker): PENDING approvals past their lifetime become EXPIRED. */
@Injectable()
export class ExpireDueApprovalsUseCase {
  constructor(
    @Inject(APPROVAL_REPOSITORY) private readonly approvals: ApprovalRepository,
    @Inject(AUDIT_LOG) private readonly audit: AuditLog,
    @Inject(TRANSACTION_RUNNER) private readonly tx: TransactionRunner,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async execute(limit = 100): Promise<number> {
    const due = await this.approvals.listDue(this.clock.now(), limit);
    let expired = 0;
    for (const candidate of due) {
      await this.tx.run(async () => {
        const current = await this.approvals.findForUpdate(candidate.workspaceId, candidate.id);
        if (current?.status !== "PENDING") return; // decided meanwhile
        await this.approvals.save(expire(current));
        await this.audit.record({
          workspaceId: current.workspaceId,
          actor: SYSTEM,
          action: "approval.expire",
          resourceType: "approval",
          resourceId: current.id,
          correlationId: `sweep:${current.id}`,
        });
        expired += 1;
      });
    }
    return expired;
  }
}
