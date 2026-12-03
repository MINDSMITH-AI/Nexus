import { Inject, Injectable } from "@nestjs/common";
import {
  TRANSACTION_RUNNER,
  type TransactionRunner,
} from "../../../shared/application/transaction-runner.js";
import { RecordAuditUseCase } from "../../governance/application/record-audit.use-case.js";
import { WORKSPACE_REPOSITORY, type WorkspaceRepository } from "../domain/repositories.js";
import { newWorkspace, type Workspace } from "../domain/workspace.js";

export type CreateWorkspaceInput = {
  readonly slug: string;
  readonly name: string;
  readonly timezone: string;
  readonly actor: string;
  readonly correlationId: string;
};

/**
 * Creates a tenant. Not exposed over HTTP yet: onboarding (identity context) will call it; until then it is the
 * seam for seeds and tests. The creation and its audit record commit together.
 */
@Injectable()
export class CreateWorkspaceUseCase {
  constructor(
    @Inject(WORKSPACE_REPOSITORY) private readonly workspaces: WorkspaceRepository,
    @Inject(TRANSACTION_RUNNER) private readonly tx: TransactionRunner,
    @Inject(RecordAuditUseCase) private readonly audit: RecordAuditUseCase,
  ) {}

  execute(input: CreateWorkspaceInput): Promise<Workspace> {
    const fields = newWorkspace({ slug: input.slug, name: input.name, timezone: input.timezone });
    return this.tx.run(async () => {
      const workspace = await this.workspaces.create(fields);
      await this.audit.execute({
        workspaceId: workspace.id,
        actor: input.actor,
        action: "workspace.create",
        resourceType: "workspace",
        resourceId: workspace.id,
        correlationId: input.correlationId,
        metadata: { slug: workspace.slug },
      });
      return workspace;
    });
  }
}
