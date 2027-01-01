import type { Runner, RunResult } from "../domain/runner.js";

/** Development and tests only: no sandbox and no model. Every job succeeds and costs nothing. */
export class FakeRunner implements Runner {
  run(): Promise<RunResult> {
    return Promise.resolve({ ok: true, costUsd: 0 });
  }
}
