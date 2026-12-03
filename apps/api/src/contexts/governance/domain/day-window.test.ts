import { describe, expect, it } from "vitest";
import { dayWindow } from "./day-window.js";

describe("dayWindow", () => {
  it("is the local day in the workspace's zone", () => {
    const w = dayWindow(new Date("2026-03-10T23:30:00Z"), "Europe/Vienna"); // 00:30 on the 11th in Vienna
    expect(w.start.toISOString()).toBe("2026-03-10T23:00:00.000Z");
    expect(w.end.toISOString()).toBe("2026-03-11T23:00:00.000Z");
  });

  it("is 23 hours on the spring-forward day and 25 on the fall-back day", () => {
    const spring = dayWindow(new Date("2026-03-29T12:00:00Z"), "Europe/Vienna");
    expect((spring.end.getTime() - spring.start.getTime()) / 3_600_000).toBe(23);
    const fall = dayWindow(new Date("2026-10-25T12:00:00Z"), "Europe/Vienna");
    expect((fall.end.getTime() - fall.start.getTime()) / 3_600_000).toBe(25);
  });

  it("handles a zone behind UTC", () => {
    const w = dayWindow(new Date("2026-01-01T03:00:00Z"), "America/New_York"); // still Dec 31 in New York
    expect(w.start.toISOString()).toBe("2025-12-31T05:00:00.000Z");
    expect(w.end.toISOString()).toBe("2026-01-01T05:00:00.000Z");
  });
});
