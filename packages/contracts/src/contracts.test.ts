import { describe, expect, it } from "vitest";
import { HealthResponse, SignInRequest } from "./index.js";

describe("HealthResponse", () => {
  it("accepts a report and rejects unknown fields", () => {
    expect(
      HealthResponse.safeParse({ status: "ok", checks: [{ name: "uptime", status: "up" }] }).success,
    ).toBe(true);
    expect(HealthResponse.safeParse({ status: "ok", checks: [], extra: 1 }).success).toBe(false);
  });
});

describe("SignInRequest", () => {
  it("rejects unknown fields and an empty password", () => {
    expect(SignInRequest.safeParse({ email: "a@b.co", password: "x" }).success).toBe(true);
    expect(SignInRequest.safeParse({ email: "a@b.co", password: "x", role: "admin" }).success).toBe(false);
    expect(SignInRequest.safeParse({ email: "a@b.co", password: "" }).success).toBe(false);
  });
});
