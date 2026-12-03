import type { NewProject, Project } from "./project.js";
import type { NewWorkspace, Workspace } from "./workspace.js";

export interface WorkspaceRepository {
  /** Throws a conflict when the slug is taken. */
  create(input: NewWorkspace): Promise<Workspace>;
  findById(id: string): Promise<Workspace | null>;
}

export interface ProjectRepository {
  /** Throws a conflict when the slug is taken in this workspace. */
  create(workspaceId: string, input: NewProject): Promise<Project>;
  /** Tenant-scoped: a project of another workspace is simply not found. */
  findInWorkspace(workspaceId: string, projectId: string): Promise<Project | null>;
  listInWorkspace(workspaceId: string): Promise<Project[]>;
  save(project: Project): Promise<Project>;
}

export const WORKSPACE_REPOSITORY = Symbol("WORKSPACE_REPOSITORY");
export const PROJECT_REPOSITORY = Symbol("PROJECT_REPOSITORY");
