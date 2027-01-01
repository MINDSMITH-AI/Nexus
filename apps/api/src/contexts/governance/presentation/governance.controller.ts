import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from "@nestjs/common";
import {
  DecideApprovalRequest,
  ListApprovalsQuery,
  ListAuditQuery,
  type AuditList,
  SetDailyBudgetRequest,
  SetEmergencyStopRequest,
  type Approval as ApprovalDto,
  type ApprovalList,
  type GovernanceStatus,
} from "@nexus/contracts";
import type { CallContext } from "../../../shared/domain/principal.js";
import { CurrentCall } from "../../../shared/http/current-call.decorator.js";
import { PrincipalGuard } from "../../../shared/http/principal.guard.js";
import { ZodValidationPipe } from "../../../shared/http/zod-validation.pipe.js";
import { DecideApprovalUseCase, ListApprovalsUseCase } from "../application/approvals.use-cases.js";
import { SetDailyBudgetUseCase, SetEmergencyStopUseCase } from "../application/emergency-stop.use-cases.js";
import {
  GetGovernanceStatusUseCase,
  type GovernanceStatusView,
} from "../application/governance-status.use-case.js";
import { ListAuditUseCase } from "../application/list-audit.use-case.js";
import type { Approval } from "../domain/approval.js";
import { toUsd } from "../domain/money.js";

const toStatus = (v: GovernanceStatusView): GovernanceStatus => ({
  emergencyStop: {
    engaged: v.controls.emergencyStopEngaged,
    changedAt: v.controls.emergencyStopChangedAt?.toISOString() ?? null,
  },
  budget: {
    dailyCapUsd: toUsd(v.budget.capMicros),
    spentTodayUsd: toUsd(v.budget.spentMicros),
    remainingUsd: toUsd(v.budget.remainingMicros),
    timezone: v.timezone,
    resetsAt: v.resetsAt.toISOString(),
    exhausted: v.budget.exhausted,
  },
});

const toApprovalDto = (a: Approval): ApprovalDto => ({
  id: a.id,
  projectId: a.projectId,
  subjectType: a.subjectType,
  subjectId: a.subjectId,
  riskTier: a.riskTier,
  status: a.status,
  action: { ...a.action },
  actionHash: a.actionHash,
  createdAt: a.createdAt.toISOString(),
  expiresAt: a.expiresAt.toISOString(),
  decidedAt: a.decidedAt?.toISOString() ?? null,
  decidedBy: a.decidedBy,
  error: a.error,
});

@Controller("v1")
@UseGuards(PrincipalGuard)
export class GovernanceController {
  constructor(
    @Inject(GetGovernanceStatusUseCase) private readonly status: GetGovernanceStatusUseCase,
    @Inject(SetEmergencyStopUseCase) private readonly stop: SetEmergencyStopUseCase,
    @Inject(SetDailyBudgetUseCase) private readonly budget: SetDailyBudgetUseCase,
    @Inject(ListApprovalsUseCase) private readonly list: ListApprovalsUseCase,
    @Inject(DecideApprovalUseCase) private readonly decide: DecideApprovalUseCase,
    @Inject(ListAuditUseCase) private readonly auditLog: ListAuditUseCase,
  ) {}

  @Get("governance")
  async get(@CurrentCall() ctx: CallContext): Promise<GovernanceStatus> {
    return toStatus(await this.status.execute(ctx));
  }

  @Put("governance/emergency-stop")
  async setStop(
    @CurrentCall() ctx: CallContext,
    @Body(new ZodValidationPipe(SetEmergencyStopRequest)) body: SetEmergencyStopRequest,
  ): Promise<GovernanceStatus> {
    return toStatus(await this.stop.execute(ctx, body.engaged));
  }

  @Put("governance/budget")
  async setBudget(
    @CurrentCall() ctx: CallContext,
    @Body(new ZodValidationPipe(SetDailyBudgetRequest)) body: SetDailyBudgetRequest,
  ): Promise<GovernanceStatus> {
    return toStatus(await this.budget.execute(ctx, body.dailyCapUsd));
  }

  @Get("audit")
  async audit(
    @CurrentCall() ctx: CallContext,
    @Query(new ZodValidationPipe(ListAuditQuery)) query: ListAuditQuery,
  ): Promise<AuditList> {
    const records = await this.auditLog.execute(ctx, query);
    return {
      items: records.map((r) => ({
        id: r.id,
        occurredAt: r.occurredAt.toISOString(),
        actor: r.actor,
        action: r.action,
        resourceType: r.resourceType,
        resourceId: r.resourceId,
        outcome: r.outcome,
        correlationId: r.correlationId,
        metadata: { ...r.metadata },
      })),
    };
  }

  @Get("approvals")
  async approvals(
    @CurrentCall() ctx: CallContext,
    @Query(new ZodValidationPipe(ListApprovalsQuery)) query: ListApprovalsQuery,
  ): Promise<ApprovalList> {
    return { items: (await this.list.execute(ctx, query.status)).map(toApprovalDto) };
  }

  @Post("approvals/:id/decision")
  @HttpCode(200)
  async decision(
    @CurrentCall() ctx: CallContext,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(DecideApprovalRequest)) body: DecideApprovalRequest,
  ): Promise<ApprovalDto> {
    return toApprovalDto(
      await this.decide.execute(ctx, {
        approvalId: id,
        decision: body.decision,
        actionHash: body.actionHash,
      }),
    );
  }
}
