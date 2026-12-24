import { Global, Module } from "@nestjs/common";
import { PRINCIPAL_RESOLVER } from "../../shared/application/principal-resolver.js";
import { loadEnv } from "../../shared/config/env.js";
import { DevHeaderResolver } from "../../shared/infrastructure/principal-resolvers.js";
import { GovernanceModule } from "../governance/governance.module.js";
import { WorkspacesModule } from "../workspaces/workspaces.module.js";
import { PASSWORD_HASHER, SIGN_IN_THROTTLE } from "./application/ports.js";
import { RegisterOrganizationUseCase } from "./application/register-organization.use-case.js";
import { GetCurrentPrincipalUseCase, SignOutUseCase } from "./application/session.use-cases.js";
import { SignInUseCase } from "./application/sign-in.use-case.js";
import { ORGANIZATION_REPOSITORY, SESSION_REPOSITORY, USER_REPOSITORY } from "./domain/ports.js";
import { InMemorySignInThrottle } from "./infrastructure/in-memory-sign-in-throttle.js";
import {
  PrismaOrganizationRepository,
  PrismaSessionRepository,
  PrismaUserRepository,
} from "./infrastructure/prisma-identity.repositories.js";
import { ScryptPasswordHasher } from "./infrastructure/scrypt-password-hasher.js";
import { AuthController } from "./presentation/auth.controller.js";
import { FirstMatchResolver, SessionPrincipalResolver } from "./presentation/session-principal.resolver.js";

/** Global because it provides PRINCIPAL_RESOLVER, which every context's PrincipalGuard consumes. */
@Global()
@Module({
  imports: [GovernanceModule, WorkspacesModule],
  controllers: [AuthController],
  providers: [
    { provide: USER_REPOSITORY, useClass: PrismaUserRepository },
    { provide: ORGANIZATION_REPOSITORY, useClass: PrismaOrganizationRepository },
    { provide: SESSION_REPOSITORY, useClass: PrismaSessionRepository },
    { provide: PASSWORD_HASHER, useClass: ScryptPasswordHasher },
    { provide: SIGN_IN_THROTTLE, useClass: InMemorySignInThrottle },
    SignInUseCase,
    RegisterOrganizationUseCase,
    SignOutUseCase,
    GetCurrentPrincipalUseCase,
    SessionPrincipalResolver,
    {
      provide: PRINCIPAL_RESOLVER,
      inject: [SessionPrincipalResolver],
      // Production trusts sessions only; the x-dev-* headers are a development and test fallback behind them.
      useFactory: (session: SessionPrincipalResolver) =>
        new FirstMatchResolver(
          loadEnv().NODE_ENV === "production" ? [session] : [session, new DevHeaderResolver()],
        ),
    },
  ],
  exports: [PRINCIPAL_RESOLVER, PASSWORD_HASHER, USER_REPOSITORY, ORGANIZATION_REPOSITORY],
})
export class IdentityModule {}
