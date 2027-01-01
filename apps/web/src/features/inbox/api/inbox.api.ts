import { Approval, ApprovalList, type DecideApprovalRequest } from "@nexus/contracts";
import { getJson, postJson } from "@/shared/lib/http";

export const inboxKeys = { pending: ["inbox", "pending"] as const };

export const fetchPendingApprovals = (signal?: AbortSignal) =>
  getJson("/v1/approvals?status=PENDING", ApprovalList, signal);

export const decideApproval = ({ id, ...body }: DecideApprovalRequest & { id: string }) =>
  postJson(`/v1/approvals/${encodeURIComponent(id)}/decision`, body, Approval);
