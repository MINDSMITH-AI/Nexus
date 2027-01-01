import { Module } from "@nestjs/common";
import { loadGitHubApp, loadWebhookSecret } from "../../shared/config/env.js";
import { GovernanceModule } from "../governance/governance.module.js";
import { WorkspacesModule } from "../workspaces/workspaces.module.js";
import { ReceiveDeliveryUseCase } from "./application/receive-delivery.use-case.js";
import { LinkInstallationUseCase } from "./application/link-installation.use-case.js";
import { BindRepositoryUseCase, ListRepositoriesUseCase } from "./application/repositories.use-cases.js";
import { GITHUB_CLIENT, INTEGRATION_REPOSITORY, WEBHOOK_SECRET } from "./domain/ports.js";
import { GitHubAppClient } from "./infrastructure/github-app.client.js";
import { PrismaIntegrationRepository } from "./infrastructure/prisma-integration.repository.js";
import { WebhooksController } from "./presentation/webhooks.controller.js";
import { RepositoriesController } from "./presentation/repositories.controller.js";

@Module({
  imports: [GovernanceModule, WorkspacesModule],
  controllers: [RepositoriesController, WebhooksController],
  providers: [
    {
      provide: GITHUB_CLIENT,
      useFactory: () => {
        const app = loadGitHubApp();
        return app ? new GitHubAppClient(app.appId, app.privateKey) : null;
      },
    },
    { provide: INTEGRATION_REPOSITORY, useClass: PrismaIntegrationRepository },
    { provide: WEBHOOK_SECRET, useFactory: () => loadWebhookSecret() },
    ReceiveDeliveryUseCase,
    LinkInstallationUseCase,
    ListRepositoriesUseCase,
    BindRepositoryUseCase,
  ],
})
export class IntegrationsModule {}
