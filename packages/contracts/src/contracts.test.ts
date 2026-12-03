import { describe, expect, it } from "vitest";
import { HealthResponse } from "./index.js";

describe("HealthResponse", () => {
  it("accepts a report and rejects unknown fields", () => {
    expect(
      HealthResponse.safeParse({ status: "ok", checks: [{ name: "uptime", status: "up" }] }).success,
    ).toBe(true);
    expect(HealthResponse.safeParse({ status: "ok", checks: [], extra: 1 }).success).toBe(false);
  });
});
