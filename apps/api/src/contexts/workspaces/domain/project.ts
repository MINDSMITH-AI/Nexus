import { conflict, validation } from "../../../shared/domain/errors.js";
import { assertSlug } from "./workspace.js";

export type Project = {
  readonly id: string;
  readonly workspaceId: string;
  readonly slug: string;
  readonly name: string;
  readonly archivedAt: Date | null;
  readonly createdAt: Date;
};

export type NewProject = { readonly slug: string; readonly name: string };

export function newProject(input: NewProject): NewProject {
  const name = input.name.trim();
  if (name.length < 1 || name.length > 120)
    throw validation("A name is 1 to 120 characters", { field: "name" });
  assertSlug(input.slug);
  return { slug: input.slug, name };
}

export const isArchived = (p: Project): boolean => p.archivedAt !== null;

/** Archiving is idempotent: an archived project stays as it was, with its original timestamp. */
export const archive = (p: Project, now: Date): Project => (isArchived(p) ? p : { ...p, archivedAt: now });

/** Work can only start in an active project. */
export function assertActive(p: Project): void {
  if (isArchived(p)) throw conflict("This project is archived", { projectId: p.id });
}
