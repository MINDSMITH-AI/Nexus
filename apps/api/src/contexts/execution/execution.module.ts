import { Module } from "@nestjs/common";
import { GovernanceModule } from "../governance/governance.module.js";
import { WorkspacesModule } from "../workspaces/workspaces.module.js";
import { DecideGateUseCase } from "./application/decide-gate.use-case.js";
import {
  CreateWorkItemUseCase,
  GetWorkItemUseCase,
  ListWorkItemsUseCase,
} from "./application/work-items.use-cases.js";
import { WORK_ITEM_REPOSITORY } from "./domain/repositories.js";
import { PrismaWorkItemRepository } from "./infrastructure/prisma-work-item.repository.js";
import { WorkItemsController } from "./presentation/work-items.controller.js";

@Module({
  imports: [GovernanceModule, WorkspacesModule],
  controllers: [WorkItemsController],
  providers: [
    { provide: WORK_ITEM_REPOSITORY, useClass: PrismaWorkItemRepository },
    CreateWorkItemUseCase,
    ListWorkItemsUseCase,
    GetWorkItemUseCase,
    DecideGateUseCase,
  ],
})
export class ExecutionModule {}
