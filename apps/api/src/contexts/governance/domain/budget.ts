import { policy } from "../../../shared/domain/errors.js";
import { formatUsd, toUsd, type Micros } from "./money.js";

export type BudgetState = {
  readonly capMicros: Micros;
  readonly spentMicros: Micros;
  readonly remainingMicros: Micros;
  readonly exhausted: boolean;
};

export function budgetState(capMicros: Micros, spentMicros: Micros): BudgetState {
  return {
    capMicros,
    spentMicros,
    remainingMicros: Math.max(0, capMicros - spentMicros),
    exhausted: spentMicros >= capMicros,
  };
}

/** BUDGET_EXHAUSTED unless `requestMicros` fits in what is left of today's budget. */
export function assertFits(
  state: BudgetState,
  requestMicros: Micros,
  what: string,
  timezone: string,
  resetsAt: Date,
): void {
  if (state.spentMicros + requestMicros <= state.capMicros) return;
  throw policy(
    "BUDGET_EXHAUSTED",
    `Today's budget can't cover this ${what}: ${formatUsd(state.remainingMicros)} of ${formatUsd(state.capMicros)} is left and it may use up to ${formatUsd(requestMicros)}. Lower its cost cap or raise the daily cap; it resets at midnight ${timezone}.`,
    {
      dailyCapUsd: toUsd(state.capMicros),
      spentTodayUsd: toUsd(state.spentMicros),
      remainingUsd: toUsd(state.remainingMicros),
      requestedUsd: toUsd(requestMicros),
      resetsAt: resetsAt.toISOString(),
    },
  );
}
