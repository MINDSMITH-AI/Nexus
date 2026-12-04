import { Inject, Injectable } from "@nestjs/common";
import {
  TRANSACTION_RUNNER,
  type TransactionRunner,
} from "../../../shared/application/transaction-runner.js";
import { CLOCK, type Clock } from "../../../shared/domain/clock.js";
import { unauthenticated } from "../../../shared/domain/errors.js";
import type { Principal } from "../../../shared/domain/principal.js";
import { RecordAuditUseCase } from "../../governance/application/record-audit.use-case.js";
import { membershipOf } from "../domain/organization.js";
import {
  ORGANIZATION_REPOSITORY,
  SESSION_REPOSITORY,
  USER_REPOSITORY,
  type OrganizationRepository,
  type SessionRepository,
  type UserRepository,
} from "../domain/ports.js";
import { hashSessionToken, revoke } from "../domain/session.js";
import type { User } from "../domain/user.js";
import { principalOf } from "./principal-of.js";

export type CurrentPrincipal = {
  readonly principal: Principal;
  readonly user: User;
  readonly expiresAt: Date;
};

const signInRequired = () => unauthenticated("UNAUTHENTICATED", "Sign in required");

/** Resolves a presented session token to who is calling. Every failure is a typed 401, never a partial result. */
@Injectable()
export class GetCurrentPrincipalUseCase {
  constructor(
    @Inject(SESSION_REPOSITORY) private readonly sessions: SessionRepository,
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(ORGANIZATION_REPOSITORY) private readonly orgs: OrganizationRepository,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async execute(token: string | undefined): Promise<CurrentPrincipal> {
    if (!token) throw signInRequired();
    const session = await this.sessions.findByTokenHash(hashSessionToken(token));
    if (!session || session.revokedAt) throw signInRequired();
    if (this.clock.now().getTime() >= session.expiresAt.getTime())
      throw unauthenticated("SESSION_EXPIRED", "Your session has expired, sign in again");

    // Membership is re-checked on every call, so removing someone from an organization ends their access at once.
    const [user, org] = await Promise.all([
      this.users.findById(session.userId),
      this.orgs.findById(session.organizationId),
    ]);
    const membership = org ? membershipOf(org, session.userId) : undefined;
    if (!user || !org || !membership) throw signInRequired();
    return {
      principal: principalOf(user.id, org.id, membership.role),
      user,
      expiresAt: session.expiresAt,
    };
  }
}

@Injectable()
export class SignOutUseCase {
  constructor(
    @Inject(SESSION_REPOSITORY) private readonly sessions: SessionRepository,
    @Inject(TRANSACTION_RUNNER) private readonly tx: TransactionRunner,
    @Inject(RecordAuditUseCase) private readonly audit: RecordAuditUseCase,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** Idempotent: an unknown, expired or already revoked token is a no-op, so sign-out never fails the client. */
  async execute(token: string | undefined, correlationId: string): Promise<void> {
    if (!token) return;
    const session = await this.sessions.findByTokenHash(hashSessionToken(token));
    if (!session || session.revokedAt) return;
    await this.tx.run(async () => {
      await this.sessions.save(revoke(session, this.clock.now()));
      await this.audit.execute({
        workspaceId: session.organizationId,
        actor: `user:${session.userId}`,
        action: "session.sign_out",
        resourceType: "session",
        resourceId: session.id,
        correlationId,
      });
    });
  }
}
