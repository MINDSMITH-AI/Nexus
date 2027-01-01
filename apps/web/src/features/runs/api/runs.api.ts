import { Run, RunList } from "@nexus/contracts";
import { getJson, postJson } from "@/shared/lib/http";

export const runKeys = { list: ["runs"] as const };

export const fetchRuns = (signal?: AbortSignal) => getJson("/v1/runs", RunList, signal);
export const startRun = (workItemId: string) =>
  postJson(
    `/v1/work-items/${encodeURIComponent(workItemId)}/runs`,
    { idempotencyKey: crypto.randomUUID() },
    Run,
  );
export const cancelRun = (id: string) =>
  postJson(`/v1/runs/${encodeURIComponent(id)}/cancel`, undefined, Run);
