import { z } from "zod";

/** R1 labels and layout, R2 a small feature, R3 data model and core logic, R4 payments, security, migrations. */
export const RiskTier = z.enum(["R1", "R2", "R3", "R4"]);
export type RiskTier = z.infer<typeof RiskTier>;

export const SpendSource = z.enum(["AGENT_RUN", "JOB_DRAFT", "TRIAGE", "PLAN", "REVIEW"]);
export type SpendSource = z.infer<typeof SpendSource>;

/** GET /v1/governance: the workspace's safety controls, as the approver sees them. */
export const GovernanceStatus = z.strictObject({
  emergencyStop: z.strictObject({ engaged: z.boolean(), changedAt: z.iso.datetime().nullable() }),
  budget: z.strictObject({
    dailyCapUsd: z.number(),
    spentTodayUsd: z.number(),
    remainingUsd: z.number(),
    timezone: z.string(),
    resetsAt: z.iso.datetime(),
    exhausted: z.boolean(),
  }),
});
export type GovernanceStatus = z.infer<typeof GovernanceStatus>;

export const SetEmergencyStopRequest = z.strictObject({ engaged: z.boolean() });
export type SetEmergencyStopRequest = z.infer<typeof SetEmergencyStopRequest>;

export const SetDailyBudgetRequest = z.strictObject({
  /** Whole cents, at least $0.01. */
  dailyCapUsd: z.number().min(0.01).max(1_000_000),
});
export type SetDailyBudgetRequest = z.infer<typeof SetDailyBudgetRequest>;

export const ApprovalStatus = z.enum(["PENDING", "APPROVED", "DENIED", "EXPIRED", "EXECUTED", "FAILED"]);
export type ApprovalStatus = z.infer<typeof ApprovalStatus>;

export const Approval = z.strictObject({
  id: z.uuid(),
  projectId: z.uuid(),
  subjectType: z.string(),
  subjectId: z.uuid(),
  riskTier: RiskTier,
  status: ApprovalStatus,
  /** What the approver is shown; `actionHash` is the sha256 of its canonical JSON, computed by the server. */
  action: z.record(z.string(), z.unknown()),
  actionHash: z.string().length(64),
  createdAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
  decidedAt: z.iso.datetime().nullable(),
  decidedBy: z.string().nullable(),
  error: z.string().nullable(),
});
export type Approval = z.infer<typeof Approval>;

export const ApprovalList = z.strictObject({ items: z.array(Approval) });
export type ApprovalList = z.infer<typeof ApprovalList>;

export const ListApprovalsQuery = z.strictObject({ status: ApprovalStatus.optional() });
export type ListApprovalsQuery = z.infer<typeof ListApprovalsQuery>;

/** The approver sends back the hash of what they were shown; a different hash is refused. */
export const DecideApprovalRequest = z.strictObject({
  decision: z.enum(["approve", "deny"]),
  actionHash: z.string().length(64),
});
export type DecideApprovalRequest = z.infer<typeof DecideApprovalRequest>;

export const AuditOutcome = z.enum(["SUCCEEDED", "DENIED", "FAILED"]);
export type AuditOutcome = z.infer<typeof AuditOutcome>;

export const AuditRecord = z.strictObject({
  id: z.uuid(),
  occurredAt: z.iso.datetime(),
  actor: z.string(),
  action: z.string(),
  resourceType: z.string(),
  resourceId: z.string(),
  outcome: AuditOutcome,
  correlationId: z.string(),
  metadata: z.record(z.string(), z.unknown()),
});
export type AuditRecord = z.infer<typeof AuditRecord>;

/** GET /v1/audit: newest first, at most 200. Each filter is an exact match. */
export const AuditList = z.strictObject({ items: z.array(AuditRecord) });
export type AuditList = z.infer<typeof AuditList>;

export const ListAuditQuery = z.strictObject({
  actor: z.string().trim().min(1).max(200).optional(),
  outcome: AuditOutcome.optional(),
  correlationId: z.string().trim().min(1).max(200).optional(),
});
export type ListAuditQuery = z.infer<typeof ListAuditQuery>;
