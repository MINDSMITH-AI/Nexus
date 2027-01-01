import { Inject, Injectable } from "@nestjs/common";
import type { Prisma } from "../../../shared/infrastructure/prisma/generated/client.js";
import { notFound } from "../../../shared/domain/errors.js";
import { PrismaService } from "../../../shared/infrastructure/prisma/prisma.service.js";
import type { Approval, ApprovalStatus, NewApproval, RiskTier } from "../domain/approval.js";
import type { AuditEntry, AuditFilter, AuditOutcome, StoredAuditEntry } from "../domain/audit.js";
import type { GovernanceControls } from "../domain/controls.js";
import type { Micros } from "../domain/money.js";
import type {
  ApprovalRepository,
  AuditLog,
  ControlsRepository,
  SpendRepository,
  WorkspaceTimezones,
} from "../domain/ports.js";
import type { NewSpendEntry, SpendEntry, SpendSource } from "../domain/spend.js";

const num = (v: bigint | number): Micros => {
  const n = Number(v);
  if (!Number.isSafeInteger(n)) throw new Error("A money amount left the safe integer range");
  return n;
};

type ControlsRow = {
  workspaceId: string;
  emergencyStopEngaged: boolean;
  emergencyStopChangedAt: Date | null;
  dailyBudgetMicros: bigint;
};
const toControls = (r: ControlsRow): GovernanceControls => ({
  workspaceId: r.workspaceId,
  emergencyStopEngaged: r.emergencyStopEngaged,
  emergencyStopChangedAt: r.emergencyStopChangedAt,
  dailyBudgetMicros: num(r.dailyBudgetMicros),
});

@Injectable()
export class PrismaControlsRepository implements ControlsRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  private async ensure(workspaceId: string): Promise<void> {
    const rows = await this.prisma.client.$executeRaw`
      INSERT INTO governance_controls (workspace_id)
      SELECT ${workspaceId}::uuid WHERE EXISTS (SELECT 1 FROM workspaces WHERE id = ${workspaceId}::uuid)
      ON CONFLICT (workspace_id) DO NOTHING`;
    if (rows === 0) {
      const exists = await this.prisma.client.governanceControls.findUnique({ where: { workspaceId } });
      if (!exists) throw notFound("Workspace");
    }
  }

  async lockForUpdate(workspaceId: string): Promise<GovernanceControls> {
    await this.ensure(workspaceId);
    await this.prisma.client
      .$queryRaw`SELECT 1 FROM governance_controls WHERE workspace_id = ${workspaceId}::uuid FOR UPDATE`;
    return this.read(workspaceId);
  }

  async lockShared(workspaceId: string): Promise<GovernanceControls> {
    await this.ensure(workspaceId);
    await this.prisma.client
      .$queryRaw`SELECT 1 FROM governance_controls WHERE workspace_id = ${workspaceId}::uuid FOR SHARE`;
    return this.read(workspaceId);
  }

  async read(workspaceId: string): Promise<GovernanceControls> {
    await this.ensure(workspaceId);
    const row = await this.prisma.client.governanceControls.findUniqueOrThrow({ where: { workspaceId } });
    return toControls(row);
  }

  async save(c: GovernanceControls): Promise<void> {
    await this.prisma.client.governanceControls.update({
      where: { workspaceId: c.workspaceId },
      data: {
        emergencyStopEngaged: c.emergencyStopEngaged,
        emergencyStopChangedAt: c.emergencyStopChangedAt,
        dailyBudgetMicros: BigInt(c.dailyBudgetMicros),
        updatedAt: new Date(),
      },
    });
  }
}

type SpendRow = {
  id: string;
  workspaceId: string;
  projectId: string;
  source: string;
  sourceId: string;
  reservedMicros: bigint;
  costMicros: bigint | null;
  createdAt: Date;
  settledAt: Date | null;
};
const toSpend = (r: SpendRow): SpendEntry => ({
  id: r.id,
  workspaceId: r.workspaceId,
  projectId: r.projectId,
  source: r.source as SpendSource,
  sourceId: r.sourceId,
  reservedMicros: num(r.reservedMicros),
  costMicros: r.costMicros === null ? null : num(r.costMicros),
  createdAt: r.createdAt,
  settledAt: r.settledAt,
});

@Injectable()
export class PrismaSpendRepository implements SpendRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async sumCounted(workspaceId: string, start: Date, end: Date): Promise<Micros> {
    const rows = await this.prisma.client.$queryRaw<{ total: bigint }[]>`
      SELECT COALESCE(SUM(COALESCE(cost_micros, reserved_micros)), 0)::bigint AS total
      FROM spend_entries
      WHERE workspace_id = ${workspaceId}::uuid AND created_at >= ${start} AND created_at < ${end}`;
    return num(rows[0]?.total ?? 0n);
  }

  async insertIfAbsent(e: NewSpendEntry): Promise<SpendEntry> {
    await this.prisma.client.$executeRaw`
      INSERT INTO spend_entries (workspace_id, project_id, source, source_id, reserved_micros)
      VALUES (${e.workspaceId}::uuid, ${e.projectId}::uuid, ${e.source}, ${e.sourceId}::uuid, ${BigInt(e.reservedMicros)})
      ON CONFLICT (source, source_id) DO NOTHING`;
    const row = await this.prisma.client.spendEntry.findUniqueOrThrow({
      where: { source_sourceId: { source: e.source, sourceId: e.sourceId } },
    });
    return toSpend(row);
  }

  async findById(workspaceId: string, id: string): Promise<SpendEntry | null> {
    const row = await this.prisma.client.spendEntry.findFirst({ where: { id, workspaceId } });
    return row ? toSpend(row) : null;
  }

  async save(e: SpendEntry): Promise<void> {
    await this.prisma.client.spendEntry.update({
      where: { id: e.id, workspaceId: e.workspaceId },
      data: { costMicros: e.costMicros === null ? null : BigInt(e.costMicros), settledAt: e.settledAt },
    });
  }
}

type ApprovalRow = {
  id: string;
  workspaceId: string;
  projectId: string;
  subjectType: string;
  subjectId: string;
  riskTier: string;
  status: string;
  action: unknown;
  actionHash: string;
  createdAt: Date;
  expiresAt: Date;
  decidedAt: Date | null;
  decidedBy: string | null;
  result: unknown;
  error: string | null;
};
const asRecord = (v: unknown): Record<string, unknown> =>
  v !== null && typeof v === "object" ? (v as Record<string, unknown>) : {};
const toApproval = (r: ApprovalRow): Approval => ({
  id: r.id,
  workspaceId: r.workspaceId,
  projectId: r.projectId,
  subjectType: r.subjectType,
  subjectId: r.subjectId,
  riskTier: r.riskTier as RiskTier,
  status: r.status as ApprovalStatus,
  action: asRecord(r.action),
  actionHash: r.actionHash,
  createdAt: r.createdAt,
  expiresAt: r.expiresAt,
  decidedAt: r.decidedAt,
  decidedBy: r.decidedBy,
  result: r.result === null ? null : asRecord(r.result),
  error: r.error,
});

@Injectable()
export class PrismaApprovalRepository implements ApprovalRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async insertIfAbsent(a: NewApproval): Promise<{ approval: Approval; created: boolean }> {
    const inserted = await this.prisma.client.$executeRaw`
      INSERT INTO approvals (workspace_id, project_id, subject_type, subject_id, risk_tier, status, action, action_hash, expires_at)
      VALUES (${a.workspaceId}::uuid, ${a.projectId}::uuid, ${a.subjectType}, ${a.subjectId}::uuid, ${a.riskTier},
              'PENDING', ${JSON.stringify(a.action)}::jsonb, ${a.actionHash}, ${a.expiresAt})
      ON CONFLICT (workspace_id, subject_type, subject_id, action_hash) DO NOTHING`;
    const row = await this.prisma.client.approval.findUniqueOrThrow({
      where: {
        workspaceId_subjectType_subjectId_actionHash: {
          workspaceId: a.workspaceId,
          subjectType: a.subjectType,
          subjectId: a.subjectId,
          actionHash: a.actionHash,
        },
      },
    });
    return { approval: toApproval(row), created: inserted === 1 };
  }

  async findForUpdate(workspaceId: string, id: string): Promise<Approval | null> {
    const locked = await this.prisma.client.$queryRaw<{ id: string }[]>`
      SELECT id FROM approvals WHERE id = ${id}::uuid AND workspace_id = ${workspaceId}::uuid FOR UPDATE`;
    if (locked.length === 0) return null;
    const row = await this.prisma.client.approval.findFirst({ where: { id, workspaceId } });
    return row ? toApproval(row) : null;
  }

  async list(workspaceId: string, status?: ApprovalStatus): Promise<Approval[]> {
    const rows = await this.prisma.client.approval.findMany({
      where: { workspaceId, ...(status ? { status } : {}) },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return rows.map(toApproval);
  }

  async listDue(now: Date, limit: number): Promise<Approval[]> {
    const rows = await this.prisma.client.approval.findMany({
      where: { status: "PENDING", expiresAt: { lte: now } },
      orderBy: { expiresAt: "asc" },
      take: limit,
    });
    return rows.map(toApproval);
  }

  async save(a: Approval): Promise<void> {
    await this.prisma.client.approval.update({
      where: { id: a.id, workspaceId: a.workspaceId },
      data: {
        status: a.status,
        decidedAt: a.decidedAt,
        decidedBy: a.decidedBy,
        error: a.error,
        ...(a.result === null ? {} : { result: a.result as Prisma.InputJsonObject }),
      },
    });
  }
}

@Injectable()
export class PrismaAuditLog implements AuditLog {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async record(e: AuditEntry): Promise<void> {
    await this.prisma.client.auditRecord.create({
      data: {
        workspaceId: e.workspaceId,
        actor: e.actor,
        action: e.action,
        resourceType: e.resourceType,
        resourceId: e.resourceId,
        correlationId: e.correlationId,
        outcome: e.outcome ?? "SUCCEEDED",
        metadata: (e.metadata ?? {}) as Prisma.InputJsonObject,
      },
    });
  }

  async list(workspaceId: string, f: AuditFilter, limit: number): Promise<StoredAuditEntry[]> {
    const rows = await this.prisma.client.auditRecord.findMany({
      where: {
        workspaceId,
        ...(f.actor ? { actor: f.actor } : {}),
        ...(f.outcome ? { outcome: f.outcome } : {}),
        ...(f.correlationId ? { correlationId: f.correlationId } : {}),
      },
      orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
      take: limit,
    });
    return rows.map((r) => ({
      ...r,
      outcome: r.outcome as AuditOutcome,
      metadata: r.metadata as Record<string, unknown>,
    }));
  }
}

/** Read-only view of another context's table: the only thing governance needs from a workspace is its zone. */
@Injectable()
export class PrismaWorkspaceTimezones implements WorkspaceTimezones {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async timezoneOf(workspaceId: string): Promise<string> {
    const w = await this.prisma.client.workspace.findUnique({
      where: { id: workspaceId },
      select: { timezone: true },
    });
    if (!w) throw notFound("Workspace");
    return w.timezone;
  }
}
