import { Inject, Injectable } from "@nestjs/common";
import {
  TRANSACTION_RUNNER,
  type TransactionRunner,
} from "../../../shared/application/transaction-runner.js";
import { CLOCK, type Clock } from "../../../shared/domain/clock.js";
import { forbidden, unauthenticated, validation } from "../../../shared/domain/errors.js";
import type { Principal } from "../../../shared/domain/principal.js";
import { RecordAuditUseCase } from "../../governance/application/record-audit.use-case.js";
import { membershipOf, type Organization } from "../domain/organization.js";
import {
  ORGANIZATION_REPOSITORY,
  SESSION_REPOSITORY,
  USER_REPOSITORY,
  type OrganizationRepository,
  type SessionRepository,
  type UserRepository,
} from "../domain/ports.js";
import { generateSessionToken, hashSessionToken, newSession } from "../domain/session.js";
import { normalizeEmail, type User } from "../domain/user.js";
import { PASSWORD_HASHER, SIGN_IN_THROTTLE, type PasswordHasher, type SignInThrottle } from "./ports.js";
import { principalOf } from "./principal-of.js";

export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type SignInInput = {
  readonly email: string;
  readonly password: string;
  readonly organizationId?: string | undefined;
  readonly correlationId: string;
};

export type SignInResult = {
  /** The only time the raw token exists outside the client: the controller puts it in the cookie. */
  readonly token: string;
  readonly user: User;
  readonly principal: Principal;
  readonly expiresAt: Date;
};

const wrongCredentials = () => unauthenticated("INVALID_CREDENTIALS", "Wrong email or password");

@Injectable()
export class SignInUseCase {
  private dummyHash: Promise<string> | undefined;

  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(ORGANIZATION_REPOSITORY) private readonly orgs: OrganizationRepository,
    @Inject(SESSION_REPOSITORY) private readonly sessions: SessionRepository,
    @Inject(PASSWORD_HASHER) private readonly hasher: PasswordHasher,
    @Inject(SIGN_IN_THROTTLE) private readonly throttle: SignInThrottle,
    @Inject(TRANSACTION_RUNNER) private readonly tx: TransactionRunner,
    @Inject(RecordAuditUseCase) private readonly audit: RecordAuditUseCase,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async execute(input: SignInInput): Promise<SignInResult> {
    const now = this.clock.now();
    const key = normalizeEmail(input.email);
    this.throttle.assertAllowed(key, now);

    const user = await this.users.findByEmail(key);
    // An unknown email still pays for one hash, so timing does not reveal which accounts exist.
    this.dummyHash ??= this.hasher.hash(generateSessionToken());
    const verified = await this.hasher.verify(input.password, user?.passwordHash ?? (await this.dummyHash));
    if (!user || !verified) {
      this.throttle.recordFailure(key, now);
      throw wrongCredentials();
    }

    const org = await this.chooseOrganization(user.id, input.organizationId);
    const membership = membershipOf(org, user.id);
    if (!membership) throw wrongCredentials(); // unreachable for a listed org; fail closed

    this.throttle.reset(key);
    const token = generateSessionToken();
    const session = await this.tx.run(async () => {
      const created = await this.sessions.create(
        newSession(
          { userId: user.id, organizationId: org.id, tokenHash: hashSessionToken(token) },
          SESSION_TTL_MS,
          now,
        ),
      );
      await this.audit.execute({
        workspaceId: org.id,
        actor: `user:${user.id}`,
        action: "session.sign_in",
        resourceType: "session",
        resourceId: created.id,
        correlationId: input.correlationId,
      });
      return created;
    });
    return {
      token,
      user,
      principal: principalOf(user.id, org.id, membership.role),
      expiresAt: session.expiresAt,
    };
  }

  private async chooseOrganization(userId: string, requested: string | undefined): Promise<Organization> {
    const orgs = await this.orgs.listForUser(userId);
    if (requested !== undefined) {
      const found = orgs.find((o) => o.id === requested);
      if (!found) throw wrongCredentials(); // a foreign organization looks exactly like a wrong password
      return found;
    }
    const [only, ...rest] = orgs;
    if (!only) throw forbidden("This account belongs to no organization");
    if (rest.length > 0) throw validation("Choose an organization", { field: "organizationId" });
    return only;
  }
}
