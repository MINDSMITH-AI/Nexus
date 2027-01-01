import { Module } from "@nestjs/common";
import { ExecutionModule } from "./contexts/execution/execution.module.js";
import { GovernanceModule } from "./contexts/governance/governance.module.js";
import { IdentityModule } from "./contexts/identity/identity.module.js";
import { IntegrationsModule } from "./contexts/integrations/integrations.module.js";
import { PlatformModule } from "./contexts/platform/platform.module.js";
import { WorkspacesModule } from "./contexts/workspaces/workspaces.module.js";
import { PrismaModule } from "./shared/infrastructure/prisma/prisma.module.js";
import { SharedModule } from "./shared/shared.module.js";

@Module({
  imports: [
    SharedModule,
    PrismaModule,
    PlatformModule,
    IdentityModule,
    WorkspacesModule,
    GovernanceModule,
    ExecutionModule,
    IntegrationsModule,
  ],
})
export class AppModule {}
