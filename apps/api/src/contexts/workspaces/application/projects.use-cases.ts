import { Inject, Injectable } from "@nestjs/common";
import {
  TRANSACTION_RUNNER,
  type TransactionRunner,
} from "../../../shared/application/transaction-runner.js";
import { CLOCK, type Clock } from "../../../shared/domain/clock.js";
import { notFound } from "../../../shared/domain/errors.js";
import { actorOf, authorize, type CallContext } from "../../../shared/domain/principal.js";
import { RecordAuditUseCase } from "../../governance/application/record-audit.use-case.js";
import { archive, assertActive, newProject, type Project } from "../domain/project.js";
import { PROJECT_REPOSITORY, type ProjectRepository } from "../domain/repositories.js";

@Injectable()
export class CreateProjectUseCase {
  constructor(
    @Inject(PROJECT_REPOSITORY) private readonly projects: ProjectRepository,
    @Inject(TRANSACTION_RUNNER) private readonly tx: TransactionRunner,
    @Inject(RecordAuditUseCase) private readonly audit: RecordAuditUseCase,
  ) {}

  execute(ctx: CallContext, input: { slug: string; name: string }): Promise<Project> {
    authorize(ctx.principal, "project.write");
    const fields = newProject(input);
    return this.tx.run(async () => {
      const project = await this.projects.create(ctx.principal.workspaceId, fields);
      await this.audit.execute({
        workspaceId: ctx.principal.workspaceId,
        actor: actorOf(ctx.principal),
        action: "project.create",
        resourceType: "project",
        resourceId: project.id,
        correlationId: ctx.correlationId,
        metadata: { slug: project.slug },
      });
      return project;
    });
  }
}

@Injectable()
export class ListProjectsUseCase {
  constructor(@Inject(PROJECT_REPOSITORY) private readonly projects: ProjectRepository) {}

  execute(ctx: CallContext): Promise<Project[]> {
    authorize(ctx.principal, "workspace.read");
    return this.projects.listInWorkspace(ctx.principal.workspaceId);
  }
}

@Injectable()
export class ArchiveProjectUseCase {
  constructor(
    @Inject(PROJECT_REPOSITORY) private readonly projects: ProjectRepository,
    @Inject(TRANSACTION_RUNNER) private readonly tx: TransactionRunner,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(RecordAuditUseCase) private readonly audit: RecordAuditUseCase,
  ) {}

  execute(ctx: CallContext, projectId: string): Promise<Project> {
    authorize(ctx.principal, "project.write");
    return this.tx.run(async () => {
      const project = await this.projects.findInWorkspace(ctx.principal.workspaceId, projectId);
      if (!project) throw notFound("Project");
      const archived = archive(project, this.clock.now());
      if (archived === project) return project; // already archived: nothing changes, nothing is recorded
      const saved = await this.projects.save(archived);
      await this.audit.execute({
        workspaceId: ctx.principal.workspaceId,
        actor: actorOf(ctx.principal),
        action: "project.archive",
        resourceType: "project",
        resourceId: project.id,
        correlationId: ctx.correlationId,
        metadata: {},
      });
      return saved;
    });
  }
}

/**
 * Public API for other contexts: the active project of this workspace, or a 404 when it doesn't exist here (a
 * project of another tenant is indistinguishable from a missing one) / a conflict when it is archived.
 */
@Injectable()
export class ResolveActiveProjectUseCase {
  constructor(@Inject(PROJECT_REPOSITORY) private readonly projects: ProjectRepository) {}

  async execute(workspaceId: string, projectId: string): Promise<Project> {
    const project = await this.projects.findInWorkspace(workspaceId, projectId);
    if (!project) throw notFound("Project");
    assertActive(project);
    return project;
  }
}
