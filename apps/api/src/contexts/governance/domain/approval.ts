import { createHash } from "node:crypto";
import { conflict, policy, validation } from "../../../shared/domain/errors.js";
import { STOP_MESSAGE } from "./controls.js";

export type RiskTier = "R0" | "R1" | "R2" | "R3";
export type ApprovalStatus = "PENDING" | "APPROVED" | "DENIED" | "EXPIRED" | "EXECUTED" | "FAILED";
export type Decision = "approve" | "deny";

export type Approval = {
  readonly id: string;
  readonly workspaceId: string;
  readonly projectId: string;
  readonly subjectType: string;
  readonly subjectId: string;
  readonly riskTier: RiskTier;
  readonly status: ApprovalStatus;
  /** Exactly what the approver is shown. */
  readonly action: Readonly<Record<string, unknown>>;
  /** sha256 of the canonical JSON of `action`, computed here and nowhere else. */
  readonly actionHash: string;
  readonly createdAt: Date;
  readonly expiresAt: Date;
  readonly decidedAt: Date | null;
  readonly decidedBy: string | null;
  readonly result: Readonly<Record<string, unknown>> | null;
  readonly error: string | null;
};

export type NewApproval = Omit<
  Approval,
  "id" | "createdAt" | "status" | "decidedAt" | "decidedBy" | "result" | "error"
> & { readonly status: "PENDING" };

/** Key order must not change the hash: objects are serialised with sorted keys, recursively. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const o = value as Record<string, unknown>;
    return `{${Object.keys(o)
      .filter((k) => o[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonicalJson(o[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

export const hashAction = (action: unknown): string =>
  createHash("sha256").update(canonicalJson(action)).digest("hex");

export function requestApproval(
  input: Pick<Approval, "workspaceId" | "projectId" | "subjectType" | "subjectId" | "riskTier" | "action">,
  ttlMs: number,
  now: Date,
): NewApproval {
  if (!Number.isFinite(ttlMs) || ttlMs <= 0) throw validation("An approval needs a positive lifetime");
  return {
    ...input,
    status: "PENDING",
    actionHash: hashAction(input.action),
    expiresAt: new Date(now.getTime() + ttlMs),
  };
}

export type DecideInput = {
  readonly decision: Decision;
  readonly actionHash: string;
  readonly actor: string;
  readonly now: Date;
  readonly stopped: boolean;
};

/**
 * Order matters: an engaged stop refuses an approve (a deny executes nothing, so it stays allowed); only a
 * PENDING approval can be decided; an expired one becomes EXPIRED instead; the approver must have seen exactly
 * this action (hash); only then is the decision recorded.
 */
export function decide(a: Approval, i: DecideInput): { approval: Approval; expired: boolean } {
  if (i.decision === "approve" && i.stopped) throw policy("EMERGENCY_STOP", STOP_MESSAGE);
  if (a.status !== "PENDING")
    throw conflict(`This approval is already ${a.status.toLowerCase()}`, { status: a.status });
  if (a.expiresAt <= i.now) return { approval: { ...a, status: "EXPIRED" }, expired: true };
  if (a.actionHash !== i.actionHash) throw conflict("The action changed since it was shown; review it again");
  return {
    approval: {
      ...a,
      status: i.decision === "approve" ? "APPROVED" : "DENIED",
      decidedAt: i.now,
      decidedBy: i.actor,
    },
    expired: false,
  };
}

/** Sweep: a PENDING approval past its lifetime expires. Anything else is left alone. */
export const isDue = (a: Approval, now: Date): boolean => a.status === "PENDING" && a.expiresAt <= now;
export const expire = (a: Approval): Approval => (a.status === "PENDING" ? { ...a, status: "EXPIRED" } : a);

/** The outside world answered: only an APPROVED approval records its outcome, once. */
export function complete(
  a: Approval,
  outcome: { ok: true; result: Record<string, unknown> } | { ok: false; error: string },
): Approval {
  if (a.status !== "APPROVED")
    throw conflict(`Only an approved action can complete; this one is ${a.status.toLowerCase()}`);
  return outcome.ok
    ? { ...a, status: "EXECUTED", result: outcome.result }
    : { ...a, status: "FAILED", error: outcome.error };
}
