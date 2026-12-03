import { validation } from "../../../shared/domain/errors.js";

export type Workspace = {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly timezone: string;
  readonly createdAt: Date;
};

export type NewWorkspace = Omit<Workspace, "id" | "createdAt">;

export const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function assertSlug(slug: string): void {
  if (slug.length > 63 || !SLUG.test(slug))
    throw validation("A slug is lowercase letters, digits and single hyphens (at most 63 characters)", {
      field: "slug",
    });
}

export function assertTimezone(timezone: string): void {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone });
  } catch {
    throw validation("Not an IANA time zone, e.g. Europe/Vienna", { field: "timezone" });
  }
}

export function newWorkspace(input: NewWorkspace): NewWorkspace {
  const name = input.name.trim();
  if (name.length < 1 || name.length > 120)
    throw validation("A name is 1 to 120 characters", { field: "name" });
  assertSlug(input.slug);
  assertTimezone(input.timezone);
  return { slug: input.slug, name, timezone: input.timezone };
}
