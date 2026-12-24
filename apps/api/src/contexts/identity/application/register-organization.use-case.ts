import { Inject, Injectable } from "@nestjs/common";
import {
  TRANSACTION_RUNNER,
  type TransactionRunner,
} from "../../../shared/application/transaction-runner.js";
import { CLOCK, type Clock } from "../../../shared/domain/clock.js";
import { validation } from "../../../shared/domain/errors.js";
import { CreateWorkspaceUseCase } from "../../workspaces/application/create-workspace.use-case.js";
import { createOrganization } from "../domain/organization.js";
import {
  ORGANIZATION_REPOSITORY,
  USER_REPOSITORY,
  type OrganizationRepository,
  type UserRepository,
} from "../domain/ports.js";
import { newUser } from "../domain/user.js";
import { PASSWORD_HASHER, type PasswordHasher } from "./ports.js";

export const MIN_PASSWORD_LENGTH = 12;

export type RegisterOrganizationInput = {
  readonly organizationName: string;
  readonly slug: string;
  readonly timezone: string;
  readonly ownerEmail: string;
  readonly ownerDisplayName: string;
  readonly ownerPassword: string;
  readonly correlationId: string;
};

/**
 * Creates a tenant with its founding owner: workspace, user and organization commit together or not at all.
 * Not exposed over HTTP: trial sign-up will call it; until then the seed command and tests do.
 */
@Injectable()
export class RegisterOrganizationUseCase {
  constructor(
    @Inject(CreateWorkspaceUseCase) private readonly createWorkspace: CreateWorkspaceUseCase,
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(ORGANIZATION_REPOSITORY) private readonly organizations: OrganizationRepository,
    @Inject(PASSWORD_HASHER) private readonly hasher: PasswordHasher,
    @Inject(TRANSACTION_RUNNER) private readonly tx: TransactionRunner,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async execute(input: RegisterOrganizationInput): Promise<{ workspaceId: string; userId: string }> {
    if (input.ownerPassword.length < MIN_PASSWORD_LENGTH)
      throw validation(`A password is at least ${String(MIN_PASSWORD_LENGTH)} characters`, {
        field: "ownerPassword",
      });
    const owner = newUser({
      email: input.ownerEmail,
      displayName: input.ownerDisplayName,
      passwordHash: await this.hasher.hash(input.ownerPassword),
    });
    return this.tx.run(async () => {
      const workspace = await this.createWorkspace.execute({
        slug: input.slug,
        name: input.organizationName,
        timezone: input.timezone,
        actor: owner.email,
        correlationId: input.correlationId,
      });
      const user = await this.users.create(owner);
      await this.organizations.save(
        createOrganization(workspace.id, input.organizationName, user.id, this.clock.now()),
      );
      return { workspaceId: workspace.id, userId: user.id };
    });
  }
}
