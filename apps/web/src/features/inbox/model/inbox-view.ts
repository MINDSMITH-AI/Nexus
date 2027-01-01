import type { Approval } from "@nexus/contracts";
import { ageLabel } from "@/features/work-items/model/work-item-view";

/** What the approver is shown: every field of the action the hash binds, nothing summarised away. */
export function toApprovalView(a: Approval, now: number) {
  const fields: [string, string][] = Object.entries(a.action).map(([key, value]) => [
    key,
    typeof value === "string" ? value : JSON.stringify(value),
  ]);
  const title = a.action["title"] ?? a.action["type"];
  return {
    id: a.id,
    title: typeof title === "string" ? title : a.subjectType,
    subject: a.subjectType,
    riskTier: a.riskTier,
    age: ageLabel(a.createdAt, now),
    expires: new Date(a.expiresAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }),
    expired: Date.parse(a.expiresAt) <= now,
    fields,
    actionHash: a.actionHash,
  };
}

export type ApprovalView = ReturnType<typeof toApprovalView>;
