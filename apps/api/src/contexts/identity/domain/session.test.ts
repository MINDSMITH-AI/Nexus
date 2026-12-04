import { describe, expect, it } from "vitest";
import {
  generateSessionToken,
  hashSessionToken,
  isActive,
  newSession,
  revoke,
  type Session,
} from "./session.js";

const now = new Date("2026-01-01T00:00:00Z");
const live = (): Session => ({
  id: "s",
  ...newSession({ userId: "u", organizationId: "o", tokenHash: "h" }, 60_000, now),
  revokedAt: null,
});

describe("session", () => {
  it("tokens are unique, long, and hash deterministically without equalling the token", () => {
    const a = generateSessionToken();
    expect(a).not.toBe(generateSessionToken());
    expect(a.length).toBeGreaterThanOrEqual(43);
    expect(hashSessionToken(a)).toBe(hashSessionToken(a));
    expect(hashSessionToken(a)).not.toBe(a);
  });
  it("is active until it expires (boundary exclusive)", () => {
    expect(isActive(live(), new Date(now.getTime() + 59_999))).toBe(true);
    expect(isActive(live(), new Date(now.getTime() + 60_000))).toBe(false);
  });
  it("is inactive once revoked, and revoking twice keeps the first time", () => {
    const r = revoke(live(), now);
    expect(isActive(r, now)).toBe(false);
    expect(revoke(r, new Date(now.getTime() + 1)).revokedAt).toBe(now);
  });
  it("rejects a non-positive lifetime", () => {
    expect(() => newSession({ userId: "u", organizationId: "o", tokenHash: "h" }, 0, now)).toThrow();
  });
});
