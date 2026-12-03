import type { HealthProbe, ProbeResult } from "../domain/health-report.js";

/** The process is running and answering. */
export class ProcessProbe implements HealthProbe {
  check(): Promise<ProbeResult> {
    return Promise.resolve({ name: "process", up: true });
  }
}
