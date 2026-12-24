import { createHash, randomBytes } from "node:crypto";
import { validation } from "../../../shared/domain/errors.js";

export type Session = {
  readonly id: string;
  readonly userId: string;
  /** The organization (= workspace) the session acts in. */
  readonly organizationId: string;
  /** sha256 of the opaque token; the token itself is never stored. */
  readonly tokenHash: string;
  readonly createdAt: Date;
  readonly expiresAt: Date;
  readonly revokedAt: Date | null;
};

export type NewSession = Omit<Session, "id" | "revokedAt">;

/** 256 bits from the CSPRNG, URL-safe. Shown to the client once, in the cookie. */
export const generateSessionToken = (): string => randomBytes(32).toString("base64url");

/** A fast hash is correct here: the input is 256 random bits, not a guessable password. */
export const hashSessionToken = (token: string): string => createHash("sha256").update(token).digest("hex");

export function newSession(
  input: { userId: string; organizationId: string; tokenHash: string },
  ttlMs: number,
  now: Date,
): NewSession {
  if (!Number.isSafeInteger(ttlMs) || ttlMs <= 0) throw validation("A session lives for a positive time");
  return { ...input, createdAt: now, expiresAt: new Date(now.getTime() + ttlMs) };
}

export const isActive = (s: Session, now: Date): boolean =>
  s.revokedAt === null && now.getTime() < s.expiresAt.getTime();

export const revoke = (s: Session, now: Date): Session => (s.revokedAt ? s : { ...s, revokedAt: now });
