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
