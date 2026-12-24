import type { GovernanceStatus } from "@nexus/contracts";

const usd = (n: number): string => `$${n.toFixed(2)}`;

/** A cap typed by a person: whole cents, at least $0.01, at most $1,000,000. */
export function parseCap(text: string): number | null {
  const t = text.trim().replace(/^\$/, "");
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(t)) return null;
  const n = Number(t);
  return n >= 0.01 && n <= 1_000_000 ? n : null;
}

export type SettingsView = {
  stopped: boolean;
  stopLabel: string;
  stopDetail: string;
  cap: string;
  spent: string;
  remaining: string;
  exhausted: boolean;
  resets: string;
};

export function toSettingsView(g: GovernanceStatus): SettingsView {
  const { emergencyStop: stop, budget } = g;
  return {
    stopped: stop.engaged,
    stopLabel: stop.engaged ? "Engaged" : "Off",
    stopDetail: stop.engaged
      ? "Nothing new can start and approvals cannot execute until it is released."
      : "Work runs normally.",
    cap: budget.dailyCapUsd.toFixed(2),
    spent: usd(budget.spentTodayUsd),
    remaining: usd(budget.remainingUsd),
    exhausted: budget.exhausted,
    resets: `Resets at ${new Date(budget.resetsAt).toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: budget.timezone,
    })} (${budget.timezone})`,
  };
}
