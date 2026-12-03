import { describe, expect, it } from "vitest";
import type { DomainError } from "../../../shared/domain/errors.js";
import { assertNotStopped, setDailyBudget, setEmergencyStop, type GovernanceControls } from "./controls.js";

const base: GovernanceControls = {
  workspaceId: "w",
  emergencyStopEngaged: false,
  emergencyStopChangedAt: null,
  dailyBudgetMicros: 20_000_000,
};
const now = new Date("2026-01-01T00:00:00Z");

const thrown = (fn: () => unknown): DomainError | undefined => {
  try {
    fn();
  } catch (e) {
    return e as DomainError;
  }
  return undefined;
};

describe("emergency stop", () => {
  it("engages once; repeating the state changes nothing", () => {
    const a = setEmergencyStop(base, true, now);
    expect(a.changed).toBe(true);
    expect(a.value.emergencyStopChangedAt).toEqual(now);
    expect(setEmergencyStop(a.value, true, new Date()).changed).toBe(false);
    expect(setEmergencyStop(base, false, now).changed).toBe(false);
  });

  it("refuses new work with EMERGENCY_STOP while engaged", () => {
    expect(
      thrown(() => {
        assertNotStopped({ ...base, emergencyStopEngaged: true });
      }),
    ).toMatchObject({
      code: "EMERGENCY_STOP",
      kind: "policy",
    });
    expect(
      thrown(() => {
        assertNotStopped(base);
      }),
    ).toBeUndefined();
  });
});

describe("daily budget", () => {
  it("rounds to whole cents and refuses less than one cent", () => {
    expect(setDailyBudget(base, 12.344).value.dailyBudgetMicros).toBe(12_340_000);
    expect(() => setDailyBudget(base, 0.004)).toThrow(
      expect.objectContaining({ kind: "validation" }) as DomainError,
    );
    expect(() => setDailyBudget(base, Number.NaN)).toThrow();
  });

  it("reports no change for the same cap", () => {
    expect(setDailyBudget(base, 20).changed).toBe(false);
  });
});
