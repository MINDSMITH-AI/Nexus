import type { Job } from "./job.js";

/** What the sandbox reports back. The cost is measured usage, never model text. */
export type RunResult = { readonly ok: boolean; readonly costUsd: number };

/** Executes one job in a sandbox. */
export interface Runner {
  run(job: Job): Promise<RunResult>;
}

/** `null` when no runner is configured: jobs then wait in the queue. */
export const RUNNER = Symbol("RUNNER");
