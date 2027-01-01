import { Inject, Injectable } from "@nestjs/common";
import { conflict } from "../../../shared/domain/errors.js";
import { PrismaService } from "../../../shared/infrastructure/prisma/prisma.service.js";
import type { Job, JobKind, JobState, NewJob } from "../domain/job.js";
import type { JobRepository } from "../domain/repositories.js";

type Row = Omit<Job, "kind" | "state"> & { kind: string; state: string };

// The CHECK constraints of migration 0008 guarantee the two unions.
const toDomain = (r: Row): Job => ({ ...r, kind: r.kind as JobKind, state: r.state as JobState });

@Injectable()
export class PrismaJobRepository implements JobRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async insertIfAbsent(job: NewJob): Promise<{ job: Job; created: boolean }> {
    const { count } = await this.prisma.client.job.createMany({
      data: [{ ...job, argv: [...job.argv], state: "queued" }],
      skipDuplicates: true,
    });
    const row = await this.prisma.client.job.findUnique({
      where: {
        workspaceId_idempotencyKey: { workspaceId: job.workspaceId, idempotencyKey: job.idempotencyKey },
      },
    });
    // Nothing inserted and no job with this key: the one-active-run index refused it.
    if (!row) throw conflict("This work item already has a run in progress");
    if (row.workItemId !== job.workItemId) throw conflict("This idempotency key was used for another run");
    return { job: toDomain(row), created: count === 1 };
  }

  async findForUpdate(workspaceId: string, jobId: string): Promise<Job | null> {
    await this.prisma.client.$queryRaw`SELECT 1 FROM jobs
      WHERE id = ${jobId}::uuid AND workspace_id = ${workspaceId}::uuid FOR UPDATE`;
    const row = await this.prisma.client.job.findFirst({ where: { id: jobId, workspaceId } });
    return row ? toDomain(row) : null;
  }

  async listInWorkspace(workspaceId: string): Promise<Job[]> {
    // shortcut: newest 200 only, add a cursor when someone needs older runs
    const rows = await this.prisma.client.job.findMany({
      where: { workspaceId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 200,
    });
    return rows.map(toDomain);
  }

  async listActiveForUpdate(workspaceId: string): Promise<Job[]> {
    await this.prisma.client.$queryRaw`SELECT 1 FROM jobs
      WHERE workspace_id = ${workspaceId}::uuid AND state IN ('queued', 'running') FOR UPDATE`;
    const rows = await this.prisma.client.job.findMany({
      where: { workspaceId, state: { in: ["queued", "running"] } },
    });
    return rows.map(toDomain);
  }

  claimNext(now: Date, leaseMs: number): Promise<Job | null> {
    return this.prisma.run(async () => {
      const found = await this.prisma.client.$queryRaw<{ id: string }[]>`
        SELECT id::text AS id FROM jobs
        WHERE state = 'queued' OR (state = 'running' AND lease_expires_at < ${now})
        ORDER BY created_at, id LIMIT 1 FOR UPDATE SKIP LOCKED`;
      const id = found[0]?.id;
      if (!id) return null;
      return toDomain(
        await this.prisma.client.job.update({
          where: { id },
          data: { state: "running", leaseExpiresAt: new Date(now.getTime() + leaseMs) },
        }),
      );
    });
  }

  async save(j: Job): Promise<void> {
    await this.prisma.client.job.update({
      where: { id: j.id, workspaceId: j.workspaceId },
      data: { state: j.state, error: j.error, finishedAt: j.finishedAt, leaseExpiresAt: j.leaseExpiresAt },
    });
  }
}
