import { z } from "zod";

export const SignInRequest = z.strictObject({
  email: z.string().trim().min(3).max(254),
  password: z.string().min(1).max(1024),
  /** Required only when the user belongs to several organizations. */
  organizationId: z.uuid().optional(),
});
export type SignInRequest = z.infer<typeof SignInRequest>;

/** Who the session is, for sign-in and `GET /v1/auth/me`. The token itself only travels in the httpOnly cookie. */
export const CurrentPrincipal = z.strictObject({
  user: z.strictObject({ id: z.uuid(), email: z.string(), displayName: z.string() }),
  workspaceId: z.uuid(),
  roles: z.array(z.enum(["admin", "approver", "viewer"])),
  sessionExpiresAt: z.iso.datetime(),
});
export type CurrentPrincipal = z.infer<typeof CurrentPrincipal>;
