import { Inject, Injectable } from "@nestjs/common";
import {
  TRANSACTION_RUNNER,
  type TransactionRunner,
} from "../../../shared/application/transaction-runner.js";
import { notFound } from "../../../shared/domain/errors.js";
import { actorOf, authorize, type CallContext } from "../../../shared/domain/principal.js";
import { RecordAuditUseCase } from "../../governance/application/record-audit.use-case.js";
import { ResolveActiveProjectUseCase } from "../../workspaces/application/projects.use-cases.js";
import { WORK_ITEM_REPOSITORY, type WorkItemRepository } from "../domain/repositories.js";
import { newWorkItem, type RiskTier, type WorkItem } from "../domain/work-item.js";

@Injectable()
export class CreateWorkItemUseCase {
  constructor(
    @Inject(WORK_ITEM_REPOSITORY) private readonly workItems: WorkItemRepository,
    @Inject(ResolveActiveProjectUseCase) private readonly activeProject: ResolveActiveProjectUseCase,
    @Inject(TRANSACTION_RUNNER) private readonly tx: TransactionRunner,
    @Inject(RecordAuditUseCase) private readonly audit: RecordAuditUseCase,
  ) {}

  execute(
    ctx: CallContext,
    input: { projectId: string; title: string; riskTier: RiskTier },
  ): Promise<WorkItem> {
    authorize(ctx.principal, "work_item.write");
    const { workspaceId } = ctx.principal;
    const draft = newWorkItem({ workspaceId, ...input });
    return this.tx.run(async () => {
      // 404 for a project of another tenant, conflict for an archived one.
      await this.activeProject.execute(workspaceId, input.projectId);
      const item = await this.workItems.create(draft);
      await this.audit.execute({
        workspaceId,
        actor: actorOf(ctx.principal),
        action: "work_item.create",
        resourceType: "work_item",
        resourceId: item.id,
        correlationId: ctx.correlationId,
        metadata: { projectId: item.projectId, riskTier: item.riskTier },
      });
      return item;
    });
  }
}

@Injectable()
export class ListWorkItemsUseCase {
  constructor(@Inject(WORK_ITEM_REPOSITORY) private readonly workItems: WorkItemRepository) {}

  execute(ctx: CallContext, projectId?: string): Promise<WorkItem[]> {
    authorize(ctx.principal, "workspace.read");
    return this.workItems.listInWorkspace(ctx.principal.workspaceId, projectId);
  }
}

@Injectable()
export class GetWorkItemUseCase {
  constructor(@Inject(WORK_ITEM_REPOSITORY) private readonly workItems: WorkItemRepository) {}

  async execute(ctx: CallContext, workItemId: string): Promise<WorkItem> {
    authorize(ctx.principal, "workspace.read");
    const item = await this.workItems.findInWorkspace(ctx.principal.workspaceId, workItemId);
    if (!item) throw notFound("Work item");
    return item;
  }
}
