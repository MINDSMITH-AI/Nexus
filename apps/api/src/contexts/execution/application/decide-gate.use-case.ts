import { Inject, Injectable } from "@nestjs/common";
import {
  TRANSACTION_RUNNER,
  type TransactionRunner,
} from "../../../shared/application/transaction-runner.js";
import { CLOCK, type Clock } from "../../../shared/domain/clock.js";
import { conflict, notFound } from "../../../shared/domain/errors.js";
import { actorOf, authorize, type CallContext, type Permission } from "../../../shared/domain/principal.js";
import {
  DecideApprovalUseCase,
  RequestApprovalUseCase,
} from "../../governance/application/approvals.use-cases.js";
import { RecordAuditUseCase } from "../../governance/application/record-audit.use-case.js";
import { WORK_ITEM_REPOSITORY, type WorkItemRepository } from "../domain/repositories.js";
import { nextStages, transition, type Stage, type WorkItem } from "../domain/work-item.js";

const GATE_PERMISSION: Partial<Record<Stage, Permission>> = {
  intake: "gate.intake",
  plan: "gate.plan",
  accept: "gate.accept",
  merge: "gate.merge",
  release: "gate.release",
};

/** The approval is requested and decided in one transaction, so its lifetime only has to cover that. */
const TTL_MS = 60_000;

/**
 * A person passes a work item through a gate, or sends it back from acceptance. The decision is an approval bound
 * to the exact item, stage and visit; that approval is the recorded event of the move.
 */
@Injectable()
export class DecideGateUseCase {
  constructor(
    @Inject(WORK_ITEM_REPOSITORY) private readonly workItems: WorkItemRepository,
    @Inject(RequestApprovalUseCase) private readonly request: RequestApprovalUseCase,
    @Inject(DecideApprovalUseCase) private readonly decide: DecideApprovalUseCase,
    @Inject(TRANSACTION_RUNNER) private readonly tx: TransactionRunner,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(RecordAuditUseCase) private readonly audit: RecordAuditUseCase,
  ) {}

  execute(
    ctx: CallContext,
    input: { workItemId: string; stage: Stage; decision: "approve" | "reject" },
  ): Promise<WorkItem> {
    authorize(ctx.principal, "approval.decide");
    const { workspaceId } = ctx.principal;
    return this.tx.run(async () => {
      const item = await this.workItems.findInWorkspace(workspaceId, input.workItemId);
      if (!item) throw notFound("Work item");
      if (item.stage !== input.stage) throw conflict("This work item moved on; reload it");
      const gate = GATE_PERMISSION[item.stage];
      if (!gate) throw conflict(`${item.stage} is not a gate; agents move work on from it`);
      // R3 and R4 belong to the tech lead or an admin at every gate (ADR-0006); the decision below checks that.
      if (item.riskTier === "R1" || item.riskTier === "R2") authorize(ctx.principal, gate);
      const reject = input.decision === "reject";
      const [forward, back] = nextStages(item.stage);
      const to = reject ? back : forward;
      if (!to) throw conflict(`Nothing can be sent back from ${item.stage}`);
      // Fail closed until two-person approval exists.
      if (!reject && item.stage === "merge" && item.riskTier === "R4")
        throw conflict("An R4 merge needs a second approver, which is not built yet");

      const approval = await this.request.execute({
        workspaceId,
        projectId: item.projectId,
        subjectType: "work_item_gate",
        subjectId: item.id,
        riskTier: item.riskTier,
        // `visit` keeps a later pass through the same gate from finding this decision again.
        action: {
          type: "work_item.gate",
          workItemId: item.id,
          title: item.title,
          stage: item.stage,
          visit: item.history.length,
        },
        ttlMs: TTL_MS,
        correlationId: ctx.correlationId,
      });
      await this.decide.execute(ctx, {
        approvalId: approval.id,
        decision: reject ? "deny" : "approve",
        actionHash: approval.actionHash,
      });
      const moved = transition(item, to, { kind: "approval", id: approval.id }, this.clock.now());
      await this.workItems.saveMove(moved);
      await this.audit.execute({
        workspaceId,
        actor: actorOf(ctx.principal),
        action: "work_item.move",
        resourceType: "work_item",
        resourceId: item.id,
        correlationId: ctx.correlationId,
        metadata: { from: item.stage, to, approvalId: approval.id },
      });
      return moved;
    });
  }
}
