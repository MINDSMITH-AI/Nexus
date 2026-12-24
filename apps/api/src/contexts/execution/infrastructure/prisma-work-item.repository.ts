import { Inject, Injectable } from "@nestjs/common";
import { PrismaService } from "../../../shared/infrastructure/prisma/prisma.service.js";
import type { WorkItemDraft, WorkItemRepository } from "../domain/repositories.js";
import type { RiskTier, Stage, WorkItem } from "../domain/work-item.js";

type Row = {
  id: string;
  workspaceId: string;
  projectId: string;
  title: string;
  riskTier: string;
  stage: string;
  createdAt: Date;
};

// The CHECK constraints of migration 0006 guarantee the two unions. Transitions are not stored yet: no use
// case moves an item, so a loaded item has no history.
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
    const row = await this.prisma.client.workItem.findFirst({ where: { id: workItemId, workspaceId } });
    return row ? toDomain(row) : null;
  }

  async listInWorkspace(workspaceId: string, projectId?: string): Promise<WorkItem[]> {
    const rows = await this.prisma.client.workItem.findMany({
      where: { workspaceId, ...(projectId ? { projectId } : {}) },
      orderBy: { createdAt: "desc" },
    });
    return rows.map(toDomain);
  }
}
