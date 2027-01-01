import { Module } from "@nestjs/common";
import { loadGitHubApp } from "../../shared/config/env.js";
import { GovernanceModule } from "../governance/governance.module.js";
import { WorkspacesModule } from "../workspaces/workspaces.module.js";
import { LinkInstallationUseCase } from "./application/link-installation.use-case.js";
import { BindRepositoryUseCase, ListRepositoriesUseCase } from "./application/repositories.use-cases.js";
import { GITHUB_CLIENT, INTEGRATION_REPOSITORY } from "./domain/ports.js";
import { GitHubAppClient } from "./infrastructure/github-app.client.js";
import { PrismaIntegrationRepository } from "./infrastructure/prisma-integration.repository.js";
import { RepositoriesController } from "./presentation/repositories.controller.js";

@Module({
  imports: [GovernanceModule, WorkspacesModule],
  controllers: [RepositoriesController],
  providers: [
    {
      provide: GITHUB_CLIENT,
      useFactory: () => {
        const app = loadGitHubApp();
        return app ? new GitHubAppClient(app.appId, app.privateKey) : null;
      },
    },
    { provide: INTEGRATION_REPOSITORY, useClass: PrismaIntegrationRepository },
    LinkInstallationUseCase,
    ListRepositoriesUseCase,
    BindRepositoryUseCase,
  ],
})
export class IntegrationsModule {}
