import { Inject, Injectable } from "@nestjs/common";
import { conflict } from "../../../shared/domain/errors.js";
import { PrismaService } from "../../../shared/infrastructure/prisma/prisma.service.js";
import type { WorkItemDraft, WorkItemRepository } from "../domain/repositories.js";
import type { RiskTier, SourceKind, Stage, WorkItem } from "../domain/work-item.js";

type Row = {
  id: string;
  workspaceId: string;
  projectId: string;
  title: string;
  riskTier: string;
  stage: string;
  createdAt: Date;
};

// The CHECK constraints of migrations 0006 and 0007 guarantee the unions. Lists don't load history.
const toDomain = (r: Row): WorkItem => ({
  ...r,
  riskTier: r.riskTier as RiskTier,
  stage: r.stage as Stage,
  history: [],
});

@Injectable()
export class PrismaWorkItemRepository implements WorkItemRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async create(input: WorkItemDraft): Promise<WorkItem> {
    const { workspaceId, projectId, title, riskTier, stage } = input;
    return toDomain(
      await this.prisma.client.workItem.create({ data: { workspaceId, projectId, title, riskTier, stage } }),
    );
  }

  async findInWorkspace(workspaceId: string, workItemId: string): Promise<WorkItem | null> {
    const row = await this.prisma.client.workItem.findFirst({
      where: { id: workItemId, workspaceId },
      include: { transitions: { orderBy: [{ at: "asc" }, { id: "asc" }] } },
    });
    if (!row) return null;
    const { transitions, ...item } = row;
    return {
      ...toDomain(item),
      history: transitions.map((t) => ({
        from: t.fromStage as Stage,
        to: t.toStage as Stage,
        source: { kind: t.sourceKind as SourceKind, id: t.sourceId },
        at: t.at,
      })),
    };
  }

  async saveMove({ id, workspaceId, history }: WorkItem): Promise<void> {
    const move = history.at(-1);
    if (!move) return;
    await this.prisma.run(async () => {
      const { count } = await this.prisma.client.workItem.updateMany({
        where: { id, workspaceId, stage: move.from },
        data: { stage: move.to },
      });
      if (count === 0) throw conflict("This work item moved on; reload it");
      await this.prisma.client.workItemTransition.create({
        data: {
          workspaceId,
          workItemId: id,
          fromStage: move.from,
          toStage: move.to,
          sourceKind: move.source.kind,
          sourceId: move.source.id,
          at: move.at,
        },
      });
    });
  }

  async listInWorkspace(workspaceId: string, projectId?: string): Promise<WorkItem[]> {
    const rows = await this.prisma.client.workItem.findMany({
      where: { workspaceId, ...(projectId ? { projectId } : {}) },
      orderBy: { createdAt: "desc" },
    });
    return rows.map(toDomain);
  }
}
