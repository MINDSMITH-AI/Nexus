import { Module } from "@nestjs/common";
import { GovernanceModule } from "../governance/governance.module.js";
import { CreateWorkspaceUseCase } from "./application/create-workspace.use-case.js";
import {
  ArchiveProjectUseCase,
  CreateProjectUseCase,
  ListProjectsUseCase,
  ResolveActiveProjectUseCase,
} from "./application/projects.use-cases.js";
import { PROJECT_REPOSITORY, WORKSPACE_REPOSITORY } from "./domain/repositories.js";
import {
  PrismaProjectRepository,
  PrismaWorkspaceRepository,
} from "./infrastructure/prisma-workspace.repositories.js";
import { ProjectsController } from "./presentation/projects.controller.js";

@Module({
  imports: [GovernanceModule],
  controllers: [ProjectsController],
  providers: [
    { provide: WORKSPACE_REPOSITORY, useClass: PrismaWorkspaceRepository },
    { provide: PROJECT_REPOSITORY, useClass: PrismaProjectRepository },
    CreateWorkspaceUseCase,
    CreateProjectUseCase,
    ListProjectsUseCase,
    ArchiveProjectUseCase,
    ResolveActiveProjectUseCase,
  ],
  exports: [CreateWorkspaceUseCase, ResolveActiveProjectUseCase],
})
export class WorkspacesModule {}
