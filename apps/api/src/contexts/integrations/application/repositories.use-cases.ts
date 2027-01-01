import { Inject, Injectable } from "@nestjs/common";
import {
  TRANSACTION_RUNNER,
  type TransactionRunner,
} from "../../../shared/application/transaction-runner.js";
import { conflict, notFound } from "../../../shared/domain/errors.js";
import { actorOf, authorize, type CallContext } from "../../../shared/domain/principal.js";
import { RecordAuditUseCase } from "../../governance/application/record-audit.use-case.js";
import { ResolveActiveProjectUseCase } from "../../workspaces/application/projects.use-cases.js";
import {
  GITHUB_CLIENT,
  INTEGRATION_REPOSITORY,
  type GitHubClient,
  type IntegrationRepository,
  type Repository,
} from "../domain/ports.js";

export type RepositoryList = {
  readonly account: string | null;
  readonly items: (Repository & { readonly projectId: string | null })[];
};

/** Admins only: the names of an organization's private repositories are not for everyone. */
@Injectable()
export class ListRepositoriesUseCase {
  constructor(
    @Inject(GITHUB_CLIENT) private readonly github: GitHubClient | null,
    @Inject(INTEGRATION_REPOSITORY) private readonly store: IntegrationRepository,
  ) {}

  async execute(ctx: CallContext): Promise<RepositoryList> {
    authorize(ctx.principal, "project.write");
    const { workspaceId } = ctx.principal;
    const installation = await this.store.findInstallation(workspaceId);
    if (!installation) return { account: null, items: [] };
    if (!this.github) throw conflict("GitHub is not configured");
    const bound = new Map(
      (await this.store.listBindings(workspaceId)).map((b) => [b.repositoryId, b.projectId]),
    );
    const repositories = await this.github.listRepositories(installation.installationId);
    return {
      account: installation.accountLogin,
      items: repositories.map((r) => ({ ...r, projectId: bound.get(r.id) ?? null })),
    };
  }
}

@Injectable()
export class BindRepositoryUseCase {
  constructor(
    @Inject(ListRepositoriesUseCase) private readonly list: ListRepositoriesUseCase,
    @Inject(INTEGRATION_REPOSITORY) private readonly store: IntegrationRepository,
    @Inject(ResolveActiveProjectUseCase) private readonly activeProject: ResolveActiveProjectUseCase,
    @Inject(TRANSACTION_RUNNER) private readonly tx: TransactionRunner,
    @Inject(RecordAuditUseCase) private readonly audit: RecordAuditUseCase,
  ) {}

  async execute(ctx: CallContext, input: { projectId: string; repositoryId: number }): Promise<void> {
    authorize(ctx.principal, "project.write");
    const { workspaceId } = ctx.principal;
    // Only a repository GitHub says this workspace's installation can see. Read before the transaction.
    const repository = (await this.list.execute(ctx)).items.find((r) => r.id === input.repositoryId);
    if (!repository) throw notFound("Repository");
    await this.tx.run(async () => {
      await this.activeProject.execute(workspaceId, input.projectId);
      await this.store.saveBinding({
        workspaceId,
        projectId: input.projectId,
        repositoryId: repository.id,
        fullName: repository.fullName,
      });
      await this.audit.execute({
        workspaceId,
        actor: actorOf(ctx.principal),
        action: "github.repository.bind",
        resourceType: "project",
        resourceId: input.projectId,
        correlationId: ctx.correlationId,
        metadata: { repositoryId: repository.id, fullName: repository.fullName },
      });
    });
  }
}
