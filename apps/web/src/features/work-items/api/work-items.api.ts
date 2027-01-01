import { WorkItem, WorkItemList, type CreateWorkItemRequest, type DecideGateRequest } from "@nexus/contracts";
import { getJson, postJson } from "@/shared/lib/http";

export const workItemKeys = {
  all: ["work-items"] as const,
  list: () => [...workItemKeys.all, "list"] as const,
  detail: (id: string) => [...workItemKeys.all, "detail", id] as const,
};

export const fetchWorkItems = (signal?: AbortSignal) => getJson("/v1/work-items", WorkItemList, signal);
export const fetchWorkItem = (id: string, signal?: AbortSignal) =>
  getJson(`/v1/work-items/${encodeURIComponent(id)}`, WorkItem, signal);
export const createWorkItem = (body: CreateWorkItemRequest) => postJson("/v1/work-items", body, WorkItem);
export const decideGate = ({ id, ...body }: DecideGateRequest & { id: string }) =>
  postJson(`/v1/work-items/${encodeURIComponent(id)}/gate`, body, WorkItem);
