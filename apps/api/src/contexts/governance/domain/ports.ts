import type { Approval, ApprovalStatus, NewApproval } from "./approval.js";
import type { AuditEntry, AuditFilter, StoredAuditEntry } from "./audit.js";
import type { GovernanceControls } from "./controls.js";
import type { Micros } from "./money.js";
import type { NewSpendEntry, SpendEntry } from "./spend.js";

export interface ControlsRepository {
  /**
   * The controls row, created with defaults on first use, locked FOR UPDATE until the transaction ends. Every
   * reservation and every stop change takes this lock first, so they queue instead of racing.
   */
  lockForUpdate(workspaceId: string): Promise<GovernanceControls>;
  /** Share-locked read: an engaging stop waits for this transaction, or this one sees it engaged. */
  lockShared(workspaceId: string): Promise<GovernanceControls>;
  read(workspaceId: string): Promise<GovernanceControls>;
  save(controls: GovernanceControls): Promise<void>;
}

export interface SpendRepository {
  /** What the ledger counts between two instants (settled cost, else the whole reservation). */
  sumCounted(workspaceId: string, start: Date, end: Date): Promise<Micros>;
  /** Idempotent on (source, sourceId): a repeated reservation returns the first one. */
  insertIfAbsent(entry: NewSpendEntry): Promise<SpendEntry>;
  findById(workspaceId: string, id: string): Promise<SpendEntry | null>;
  save(entry: SpendEntry): Promise<void>;
}

export interface ApprovalRepository {
  /** Idempotent on (workspace, subject, action hash): asking again for the same action returns the same approval. */
  insertIfAbsent(approval: NewApproval): Promise<{ approval: Approval; created: boolean }>;
  /** Tenant-scoped and locked FOR UPDATE. */
  findForUpdate(workspaceId: string, id: string): Promise<Approval | null>;
  list(workspaceId: string, status?: ApprovalStatus): Promise<Approval[]>;
  /** PENDING approvals past their lifetime, across tenants (the sweep). */
  listDue(now: Date, limit: number): Promise<Approval[]>;
  save(approval: Approval): Promise<void>;
}

export interface AuditLog {
  record(entry: AuditEntry): Promise<void>;
  /** Newest first, one workspace. */
  list(workspaceId: string, filter: AuditFilter, limit: number): Promise<StoredAuditEntry[]>;
}

/** A workspace's IANA zone: its budget day starts at local midnight. */
export interface WorkspaceTimezones {
  timezoneOf(workspaceId: string): Promise<string>;
}

export const CONTROLS_REPOSITORY = Symbol("CONTROLS_REPOSITORY");
export const SPEND_REPOSITORY = Symbol("SPEND_REPOSITORY");
export const APPROVAL_REPOSITORY = Symbol("APPROVAL_REPOSITORY");
export const AUDIT_LOG = Symbol("AUDIT_LOG");
export const WORKSPACE_TIMEZONES = Symbol("WORKSPACE_TIMEZONES");
