import { Module } from "@nestjs/common";
import { GovernanceModule } from "../governance/governance.module.js";
import { WorkspacesModule } from "../workspaces/workspaces.module.js";
import { loadEnv } from "../../shared/config/env.js";
import { RunNextJobUseCase } from "./application/run-next-job.use-case.js";
import {
  CancelRunsOnStop,
  CancelRunUseCase,
  ListRunsUseCase,
  StartRunUseCase,
} from "./application/runs.use-cases.js";
import { DecideGateUseCase } from "./application/decide-gate.use-case.js";
import {
  CreateWorkItemUseCase,
  GetWorkItemUseCase,
  ListWorkItemsUseCase,
} from "./application/work-items.use-cases.js";
import { JOB_REPOSITORY, WORK_ITEM_REPOSITORY } from "./domain/repositories.js";
import { RUNNER } from "./domain/runner.js";
import { FakeRunner } from "./infrastructure/fake-runner.js";
import { PrismaJobRepository } from "./infrastructure/prisma-job.repository.js";
import { RunsController } from "./presentation/runs.controller.js";
import { PrismaWorkItemRepository } from "./infrastructure/prisma-work-item.repository.js";
import { WorkItemsController } from "./presentation/work-items.controller.js";

@Module({
  imports: [GovernanceModule, WorkspacesModule],
  controllers: [WorkItemsController, RunsController],
  providers: [
    { provide: WORK_ITEM_REPOSITORY, useClass: PrismaWorkItemRepository },
    CreateWorkItemUseCase,
    ListWorkItemsUseCase,
    GetWorkItemUseCase,
    DecideGateUseCase,
    { provide: JOB_REPOSITORY, useClass: PrismaJobRepository },
    { provide: RUNNER, useFactory: () => (loadEnv().NEXUS_RUNNER === "fake" ? new FakeRunner() : null) },
    StartRunUseCase,
    CancelRunUseCase,
    ListRunsUseCase,
    CancelRunsOnStop,
    RunNextJobUseCase,
  ],
})
export class ExecutionModule {}
