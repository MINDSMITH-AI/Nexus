import { describe, expect, it } from "vitest";
import { DomainError } from "../../../shared/domain/errors.js";
import { assertFits, budgetState } from "./budget.js";
import { countedMicros, newReservation, settle, type SpendEntry } from "./spend.js";

const reset = new Date("2026-01-02T00:00:00Z");

describe("budget", () => {
  it("fits exactly up to the cap and refuses beyond it with the numbers", () => {
    const s = budgetState(10_000_000, 4_000_000);
    expect(s.remainingMicros).toBe(6_000_000);
    expect(() => {
      assertFits(s, 6_000_000, "agent run", "UTC", reset);
    }).not.toThrow();
    try {
      assertFits(s, 6_000_001, "agent run", "UTC", reset);
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(DomainError);
      expect((e as DomainError).code).toBe("BUDGET_EXHAUSTED");
      expect((e as DomainError).details).toMatchObject({ remainingUsd: 6, requestedUsd: 6.000001 });
    }
  });

  it("is exhausted when spent reaches the cap, and never reports negative remaining", () => {
    expect(budgetState(5_000_000, 5_000_000).exhausted).toBe(true);
    expect(budgetState(5_000_000, 7_000_000).remainingMicros).toBe(0);
  });
});

describe("spend ledger", () => {
  const entry: SpendEntry = {
    id: "1",
    workspaceId: "w",
    projectId: "p",
    source: "AGENT_RUN",
    sourceId: "s",
    reservedMicros: 3_000_000,
    costMicros: null,
    createdAt: new Date(),
    settledAt: null,
  };

  it("counts the whole reservation until it settles, then the measured cost", () => {
    expect(countedMicros(entry)).toBe(3_000_000);
    const s = settle(entry, 1_200_000, new Date());
    expect(s.changed).toBe(true);
    expect(countedMicros(s.value)).toBe(1_200_000);
  });

  it("settles once", () => {
    const first = settle(entry, 1_000_000, new Date());
    const again = settle(first.value, 2_000_000, new Date());
    expect(again.changed).toBe(false);
    expect(again.value.costMicros).toBe(1_000_000);
  });

  it("refuses an empty or fractional reservation", () => {
    expect(() => newReservation({ ...entry, reservedMicros: 0 })).toThrow(/more than zero/);
    expect(() => newReservation({ ...entry, reservedMicros: 1.5 })).toThrow();
  });
});
