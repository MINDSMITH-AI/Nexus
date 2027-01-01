import { Module } from "@nestjs/common";
import {
  CompleteApprovalUseCase,
  DecideApprovalUseCase,
  ExpireDueApprovalsUseCase,
  ListApprovalsUseCase,
  RequestApprovalUseCase,
} from "./application/approvals.use-cases.js";
import {
  AssertNotStoppedUseCase,
  SetDailyBudgetUseCase,
  SetEmergencyStopUseCase,
} from "./application/emergency-stop.use-cases.js";
import { GetGovernanceStatusUseCase } from "./application/governance-status.use-case.js";
import { ListAuditUseCase } from "./application/list-audit.use-case.js";
import { RecordAuditUseCase } from "./application/record-audit.use-case.js";
import { ReserveSpendUseCase, SettleSpendUseCase } from "./application/spend.use-cases.js";
import {
  APPROVAL_REPOSITORY,
  AUDIT_LOG,
  CONTROLS_REPOSITORY,
  SPEND_REPOSITORY,
  WORKSPACE_TIMEZONES,
} from "./domain/ports.js";
import {
  PrismaApprovalRepository,
  PrismaAuditLog,
  PrismaControlsRepository,
  PrismaSpendRepository,
  PrismaWorkspaceTimezones,
} from "./infrastructure/prisma-governance.repositories.js";
import { GovernanceController } from "./presentation/governance.controller.js";

@Module({
  controllers: [GovernanceController],
  providers: [
    { provide: CONTROLS_REPOSITORY, useClass: PrismaControlsRepository },
    { provide: SPEND_REPOSITORY, useClass: PrismaSpendRepository },
    { provide: APPROVAL_REPOSITORY, useClass: PrismaApprovalRepository },
    { provide: AUDIT_LOG, useClass: PrismaAuditLog },
    { provide: WORKSPACE_TIMEZONES, useClass: PrismaWorkspaceTimezones },
    RecordAuditUseCase,
    ListAuditUseCase,
    GetGovernanceStatusUseCase,
    SetEmergencyStopUseCase,
    SetDailyBudgetUseCase,
    AssertNotStoppedUseCase,
    ReserveSpendUseCase,
    SettleSpendUseCase,
    RequestApprovalUseCase,
    ListApprovalsUseCase,
    DecideApprovalUseCase,
    CompleteApprovalUseCase,
    ExpireDueApprovalsUseCase,
  ],
  // The public API other contexts may call.
  exports: [
    DecideApprovalUseCase,
    RecordAuditUseCase,
    AssertNotStoppedUseCase,
    ReserveSpendUseCase,
    SettleSpendUseCase,
    RequestApprovalUseCase,
    CompleteApprovalUseCase,
    ExpireDueApprovalsUseCase,
  ],
})
export class GovernanceModule {}
