import { describe, expect, it } from "vitest";
import { clearedSessionCookie, readCookie, sessionCookie } from "./session-cookie.js";

describe("session cookie", () => {
  it("reads one cookie among several, and ignores look-alikes", () => {
    expect(readCookie("a=1; nexus_session=tok; b=2", "nexus_session")).toBe("tok");
    expect(readCookie("xnexus_session=no", "nexus_session")).toBeUndefined();
    expect(readCookie("nexus_session=", "nexus_session")).toBeUndefined();
    expect(readCookie(undefined, "nexus_session")).toBeUndefined();
  });

  it("sets httpOnly, SameSite=Lax and Secure when asked; clearing expires it", () => {
    expect(sessionCookie("t", 60, true)).toBe(
      "nexus_session=t; HttpOnly; SameSite=Lax; Path=/; Max-Age=60; Secure",
    );
    expect(sessionCookie("t", 60, false)).not.toContain("Secure");
    expect(clearedSessionCookie(false)).toContain("Max-Age=0");
  });
});
