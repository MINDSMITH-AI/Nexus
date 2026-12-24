import type { GovernanceStatus } from "@nexus/contracts";
import { describe, expect, it } from "vitest";
import { parseCap, toSettingsView } from "./settings-view";

const status = (over: Partial<GovernanceStatus["budget"]> = {}, engaged = false): GovernanceStatus => ({
  emergencyStop: { engaged, changedAt: null },
  budget: {
    dailyCapUsd: 25,
    spentTodayUsd: 3.5,
    remainingUsd: 21.5,
    timezone: "Europe/Vienna",
    resetsAt: "2026-12-24T23:00:00.000Z",
    exhausted: false,
    ...over,
  },
});

describe("parseCap", () => {
  it.each([
    ["25", 25],
    [" $12.50 ", 12.5],
    ["0.01", 0.01],
    ["1000000", 1_000_000],
  ])("accepts %j", (text, value) => {
    expect(parseCap(text)).toBe(value);
  });

  it.each(["", "0", "0.001", "-5", "12,50", "abc", "1000001", "1e3"])("rejects %j", (text) => {
    expect(parseCap(text)).toBeNull();
  });
});

describe("toSettingsView", () => {
  it("formats money and the reset time in the workspace's timezone", () => {
    expect(toSettingsView(status())).toMatchObject({
      stopped: false,
      stopLabel: "Off",
      cap: "25.00",
      spent: "$3.50",
      remaining: "$21.50",
      resets: "Resets at 00:00 (Europe/Vienna)",
    });
  });

  it("says what an engaged stop does", () => {
    const v = toSettingsView(status({}, true));
    expect(v.stopLabel).toBe("Engaged");
    expect(v.stopDetail).toContain("Nothing new can start");
  });
});
