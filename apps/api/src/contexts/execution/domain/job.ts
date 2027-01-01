import { conflict } from "../../../shared/domain/errors.js";
import type { Stage, WorkItem } from "./work-item.js";

export const JOB_KINDS = ["triage", "build", "verify"] as const;
export type JobKind = (typeof JOB_KINDS)[number];
export type JobState = "queued" | "running" | "succeeded" | "failed" | "cancelled";

export type Job = {
  readonly id: string;
  readonly workspaceId: string;
  readonly projectId: string;
  readonly workItemId: string;
  readonly kind: JobKind;
  /** Fixed command built from validated fields only; never shell text (AGENTS.md 5.1). */
  readonly argv: readonly string[];
  readonly state: JobState;
  readonly idempotencyKey: string;
  readonly leaseExpiresAt: Date | null;
  readonly error: string | null;
  readonly createdAt: Date;
  readonly finishedAt: Date | null;
};

export type NewJob = Pick<
  Job,
  "workspaceId" | "projectId" | "workItemId" | "kind" | "argv" | "idempotencyKey"
>;

const isAgentStage = (stage: Stage): stage is JobKind => (JOB_KINDS as readonly Stage[]).includes(stage);

/** A run does the work of the agent stage the item is in. */
export function newJob(item: WorkItem, idempotencyKey: string): NewJob {
  if (!isAgentStage(item.stage))
    throw conflict(`There is nothing to run at ${item.stage}`, { stage: item.stage });
  return {
    workspaceId: item.workspaceId,
    projectId: item.projectId,
    workItemId: item.id,
    kind: item.stage,
    argv: ["nexus-agent", item.stage, "--work-item", item.id],
    idempotencyKey,
  };
}

export const isActive = (job: Job): boolean => job.state === "queued" || job.state === "running";

export function cancel(job: Job, now: Date): Job {
  if (!isActive(job)) throw conflict(`This run already ${job.state}`);
  return { ...job, state: "cancelled", finishedAt: now, leaseExpiresAt: null };
}

export function finish(job: Job, ok: boolean, now: Date, error: string | null = null): Job {
  return { ...job, state: ok ? "succeeded" : "failed", error, finishedAt: now, leaseExpiresAt: null };
}
