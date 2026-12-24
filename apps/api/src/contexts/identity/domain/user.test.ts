import { describe, expect, it } from "vitest";
import { newUser } from "./user.js";

const ok = { email: "  Ada@Example.COM ", displayName: " Ada ", passwordHash: "x" };

describe("user", () => {
  it("normalizes email and name", () => {
    expect(newUser(ok)).toEqual({ email: "ada@example.com", displayName: "Ada", passwordHash: "x" });
  });
  it.each([
    { ...ok, email: "nope" },
    { ...ok, displayName: " " },
    { ...ok, passwordHash: "" },
  ])("rejects %j", (bad) => {
    expect(() => newUser(bad)).toThrow();
  });
});
