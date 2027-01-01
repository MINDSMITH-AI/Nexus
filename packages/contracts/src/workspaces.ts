import { z } from "zod";

const Slug = z
  .string()
  .max(63)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "lowercase letters, digits and single hyphens");

export const Workspace = z.strictObject({
  id: z.uuid(),
  slug: Slug,
  name: z.string().min(1).max(120),
  timezone: z.string().min(1),
  createdAt: z.iso.datetime(),
});
export type Workspace = z.infer<typeof Workspace>;

export const CreateWorkspaceRequest = z.strictObject({
  slug: Slug,
  name: z.string().trim().min(1).max(120),
  /** IANA zone; the workspace's budget day starts at local midnight. */
  timezone: z.string().min(1).max(64),
});
export type CreateWorkspaceRequest = z.infer<typeof CreateWorkspaceRequest>;

export const Project = z.strictObject({
  id: z.uuid(),
  workspaceId: z.uuid(),
  slug: Slug,
  name: z.string().min(1).max(120),
  archivedAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
});
export type Project = z.infer<typeof Project>;

export const ProjectList = z.strictObject({ items: z.array(Project) });
export type ProjectList = z.infer<typeof ProjectList>;

export const CreateProjectRequest = z.strictObject({
  slug: Slug,
  name: z.string().trim().min(1).max(120),
});
export type CreateProjectRequest = z.infer<typeof CreateProjectRequest>;

/** GET /v1/repositories: what the linked GitHub installation can see. `account` is null until one is linked. */
export const RepositoryList = z.strictObject({
  account: z.string().nullable(),
  items: z.array(
    z.strictObject({
      id: z.number().int(),
      fullName: z.string(),
      private: z.boolean(),
      defaultBranch: z.string(),
      projectId: z.uuid().nullable(),
    }),
  ),
});
export type RepositoryList = z.infer<typeof RepositoryList>;

/** PUT /v1/projects/:id/repository. */
export const BindRepositoryRequest = z.strictObject({ repositoryId: z.number().int().positive() });
export type BindRepositoryRequest = z.infer<typeof BindRepositoryRequest>;
