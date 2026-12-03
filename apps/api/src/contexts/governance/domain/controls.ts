import { policy, validation } from "../../../shared/domain/errors.js";
import { toMicros, type Micros } from "./money.js";

/** A workspace's safety controls: the emergency stop and the daily budget cap. */
export type GovernanceControls = {
  readonly workspaceId: string;
  readonly emergencyStopEngaged: boolean;
  readonly emergencyStopChangedAt: Date | null;
  readonly dailyBudgetMicros: Micros;
};

export const DEFAULT_DAILY_BUDGET_MICROS: Micros = 20_000_000;

export const STOP_MESSAGE =
  "Emergency stop is engaged: nothing new can start and approvals can't execute until it is released.";

/** Guard for anything that would start work, spend, or execute an approval. */
export function assertNotStopped(c: GovernanceControls): void {
  if (c.emergencyStopEngaged) throw policy("EMERGENCY_STOP", STOP_MESSAGE);
}

export type Changed<T> = { readonly value: T; readonly changed: boolean };

/** Repeating the current state changes nothing (and so records nothing). */
export function setEmergencyStop(
  c: GovernanceControls,
  engaged: boolean,
  now: Date,
): Changed<GovernanceControls> {
  if (c.emergencyStopEngaged === engaged) return { value: c, changed: false };
  return { value: { ...c, emergencyStopEngaged: engaged, emergencyStopChangedAt: now }, changed: true };
}

/** The cap is whole cents, at least one cent. */
export function setDailyBudget(c: GovernanceControls, capUsd: number): Changed<GovernanceControls> {
  const micros = toMicros(Math.round(capUsd * 100) / 100);
  if (!Number.isFinite(capUsd) || micros < 10_000)
    throw validation("The daily cap must be at least $0.01", { field: "dailyCapUsd" });
  if (micros === c.dailyBudgetMicros) return { value: c, changed: false };
  return { value: { ...c, dailyBudgetMicros: micros }, changed: true };
}
