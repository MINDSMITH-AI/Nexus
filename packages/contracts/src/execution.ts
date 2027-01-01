import { z } from "zod";
import { RiskTier } from "./governance.js";

/** The line a work item moves along, in order. */
export const Stage = z.enum([
  "intake",
  "triage",
  "plan",
  "build",
  "verify",
  "accept",
  "merge",
  "release",
  "live",
]);
export type Stage = z.infer<typeof Stage>;

export const WorkItem = z.strictObject({
  id: z.uuid(),
  workspaceId: z.uuid(),
  projectId: z.uuid(),
  title: z.string().min(1).max(200),
  riskTier: RiskTier,
  stage: Stage,
  createdAt: z.iso.datetime(),
});
export type WorkItem = z.infer<typeof WorkItem>;

export const WorkItemList = z.strictObject({ items: z.array(WorkItem) });
export type WorkItemList = z.infer<typeof WorkItemList>;

/** POST /v1/work-items: a new item always starts in intake. */
export const CreateWorkItemRequest = z.strictObject({
  projectId: z.uuid(),
  title: z.string().trim().min(1).max(200),
  riskTier: RiskTier,
});
export type CreateWorkItemRequest = z.infer<typeof CreateWorkItemRequest>;

export const ListWorkItemsQuery = z.strictObject({ projectId: z.uuid().optional() });
export type ListWorkItemsQuery = z.infer<typeof ListWorkItemsQuery>;

/**
 * POST /v1/work-items/:id/gate. `stage` is the one the person was shown; if the item has moved, the decision is
 * refused. Only acceptance can be rejected (back to build).
 */
export const DecideGateRequest = z.strictObject({
  stage: Stage,
  decision: z.enum(["approve", "reject"]),
});
export type DecideGateRequest = z.infer<typeof DecideGateRequest>;

export const RunState = z.enum(["queued", "running", "succeeded", "failed", "cancelled"]);
export type RunState = z.infer<typeof RunState>;

/** One job of an agent stage. */
export const Run = z.strictObject({
  id: z.uuid(),
  projectId: z.uuid(),
  workItemId: z.uuid(),
  kind: z.enum(["triage", "build", "verify"]),
  argv: z.array(z.string()),
  state: RunState,
  error: z.string().nullable(),
  createdAt: z.iso.datetime(),
  finishedAt: z.iso.datetime().nullable(),
});
export type Run = z.infer<typeof Run>;

export const RunList = z.strictObject({ items: z.array(Run) });
export type RunList = z.infer<typeof RunList>;

/** POST /v1/work-items/:id/runs. The same key returns the same run. */
export const StartRunRequest = z.strictObject({ idempotencyKey: z.uuid() });
export type StartRunRequest = z.infer<typeof StartRunRequest>;
