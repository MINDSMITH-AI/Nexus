import { validation } from "../../../shared/domain/errors.js";

export type User = {
  readonly id: string;
  /** Normalized: trimmed, lower-case. Globally unique. */
  readonly email: string;
  readonly displayName: string;
  /** Opaque encoded hash (algorithm, parameters, salt, digest). Produced and verified by the PasswordHasher port. */
  readonly passwordHash: string;
  readonly createdAt: Date;
};

export type NewUser = Omit<User, "id" | "createdAt">;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const normalizeEmail = (email: string): string => email.trim().toLowerCase();

export function newUser(input: NewUser): NewUser {
  const email = normalizeEmail(input.email);
  if (email.length > 254 || !EMAIL.test(email))
    throw validation("Not a valid email address", { field: "email" });
  const displayName = input.displayName.trim();
  if (displayName.length < 1 || displayName.length > 120)
    throw validation("A display name is 1 to 120 characters", { field: "displayName" });
  if (input.passwordHash.length === 0)
    throw validation("A password hash is required", { field: "passwordHash" });
  return { email, displayName, passwordHash: input.passwordHash };
}
