import type { HealthResponse } from "@nexus/contracts";

export type HealthView = {
  readonly label: string;
  readonly tone: "ok" | "warn";
  readonly checks: readonly string[];
};

/** Pure mapping from the contract to what the screen shows. */
export const toHealthView = (h: HealthResponse): HealthView => ({
  label: h.status === "ok" ? "All systems working" : "Degraded",
  tone: h.status === "ok" ? "ok" : "warn",
  checks: h.checks.map((c) => `${c.name}: ${c.status}`),
});
