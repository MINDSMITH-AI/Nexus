import { Inject, Injectable } from "@nestjs/common";
import { conflict } from "../../../shared/domain/errors.js";
import { PrismaService } from "../../../shared/infrastructure/prisma/prisma.service.js";
import type { NewProject, Project } from "../domain/project.js";
import type { ProjectRepository, WorkspaceRepository } from "../domain/repositories.js";
import type { NewWorkspace, Workspace } from "../domain/workspace.js";

const isUniqueViolation = (e: unknown): boolean =>
  typeof e === "object" && e !== null && "code" in e && e.code === "P2002";

@Injectable()
export class PrismaWorkspaceRepository implements WorkspaceRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async create(input: NewWorkspace): Promise<Workspace> {
    try {
      return await this.prisma.client.workspace.create({ data: input });
    } catch (e) {
      if (isUniqueViolation(e))
        throw conflict("A workspace with this slug already exists", { field: "slug" });
      throw e;
    }
  }

  findById(id: string): Promise<Workspace | null> {
    return this.prisma.client.workspace.findUnique({ where: { id } });
  }
}

@Injectable()
export class PrismaProjectRepository implements ProjectRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async create(workspaceId: string, input: NewProject): Promise<Project> {
    try {
      return await this.prisma.client.project.create({ data: { workspaceId, ...input } });
    } catch (e) {
      if (isUniqueViolation(e)) throw conflict("A project with this slug already exists", { field: "slug" });
      throw e;
    }
  }

  findInWorkspace(workspaceId: string, projectId: string): Promise<Project | null> {
    return this.prisma.client.project.findFirst({ where: { id: projectId, workspaceId } });
  }

  listInWorkspace(workspaceId: string): Promise<Project[]> {
    return this.prisma.client.project.findMany({ where: { workspaceId }, orderBy: { createdAt: "asc" } });
  }

  save(project: Project): Promise<Project> {
    return this.prisma.client.project.update({
      where: { id: project.id, workspaceId: project.workspaceId },
      data: { name: project.name, archivedAt: project.archivedAt },
    });
  }
}
