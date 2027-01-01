import type { newWorkItem, WorkItem } from "./work-item.js";

/** A validated work item that has not been stored yet. */
export type WorkItemDraft = ReturnType<typeof newWorkItem>;

export interface WorkItemRepository {
  create(input: WorkItemDraft): Promise<WorkItem>;
  /** Tenant-scoped: a work item of another workspace is simply not found. */
  findInWorkspace(workspaceId: string, workItemId: string): Promise<WorkItem | null>;
  /**
   * Stores the item's latest transition, only if it is still at that transition's `from` stage; a conflict if
   * someone else moved it first.
   */
  saveMove(item: WorkItem): Promise<void>;
  /** Newest first; optionally one project of this workspace. */
  listInWorkspace(workspaceId: string, projectId?: string): Promise<WorkItem[]>;
}

export const WORK_ITEM_REPOSITORY = Symbol("WORK_ITEM_REPOSITORY");
