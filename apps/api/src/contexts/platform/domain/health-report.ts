export type ProbeResult = { readonly name: string; readonly up: boolean };

/** A dependency the service can check. Implemented in infrastructure. */
export interface HealthProbe {
  check(): Promise<ProbeResult>;
}

export const HEALTH_PROBES = Symbol("HEALTH_PROBES");

export type HealthReport = {
  readonly status: "ok" | "degraded";
  readonly checks: readonly ProbeResult[];
};

/** All probes up → ok; any down → degraded. Pure business rule. */
export const summarize = (checks: readonly ProbeResult[]): HealthReport => ({
  status: checks.every((c) => c.up) ? "ok" : "degraded",
  checks,
});
