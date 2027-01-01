import { Inject, Injectable } from "@nestjs/common";
import {
  TRANSACTION_RUNNER,
  type TransactionRunner,
} from "../../../shared/application/transaction-runner.js";
import { conflict } from "../../../shared/domain/errors.js";
import { RecordAuditUseCase } from "../../governance/application/record-audit.use-case.js";
import {
  GITHUB_CLIENT,
  INTEGRATION_REPOSITORY,
  type GitHubClient,
  type IntegrationRepository,
} from "../domain/ports.js";

/**
 * Operator only (the `github:link` command, never HTTP): an installation id is not proof of ownership, so a
 * tenant must not be able to claim one. Self-service linking needs GitHub's setup flow with user verification.
 */
@Injectable()
export class LinkInstallationUseCase {
  constructor(
    @Inject(GITHUB_CLIENT) private readonly github: GitHubClient | null,
    @Inject(INTEGRATION_REPOSITORY) private readonly store: IntegrationRepository,
    @Inject(TRANSACTION_RUNNER) private readonly tx: TransactionRunner,
    @Inject(RecordAuditUseCase) private readonly audit: RecordAuditUseCase,
  ) {}

  async execute(input: {
    workspaceId: string;
    installationId: number;
    actor: string;
    correlationId: string;
  }): Promise<void> {
    if (!this.github) throw conflict("GitHub is not configured");
    const { workspaceId, installationId } = input;
    const accountLogin = await this.github.accountOf(installationId);
    await this.tx.run(async () => {
      if (!(await this.store.insertInstallation({ workspaceId, installationId, accountLogin }))) {
        const current = await this.store.findInstallation(workspaceId);
        if (current?.installationId === installationId) return;
        throw conflict("This installation or workspace is already linked");
      }
      await this.audit.execute({
        workspaceId,
        actor: input.actor,
        action: "github.installation.link",
        resourceType: "github_installation",
        resourceId: String(installationId),
        correlationId: input.correlationId,
        metadata: { accountLogin },
      });
    });
  }
}
