import { validation } from "../../../shared/domain/errors.js";
import type { Micros } from "./money.js";

export const SPEND_SOURCES = ["AGENT_RUN", "JOB_DRAFT", "TRIAGE", "PLAN", "REVIEW"] as const;
export type SpendSource = (typeof SPEND_SOURCES)[number];

/** Human wording for refusals ("this agent run may use up to …"). */
export const SPEND_WORK: Record<SpendSource, string> = {
  AGENT_RUN: "agent run",
  JOB_DRAFT: "job draft",
  TRIAGE: "triage",
  PLAN: "plan",
  REVIEW: "review",
};

export type SpendEntry = {
  readonly id: string;
  readonly workspaceId: string;
  readonly projectId: string;
  readonly source: SpendSource;
  readonly sourceId: string;
  readonly reservedMicros: Micros;
  readonly costMicros: Micros | null;
  readonly createdAt: Date;
  readonly settledAt: Date | null;
};

export type NewSpendEntry = Pick<
  SpendEntry,
  "workspaceId" | "projectId" | "source" | "sourceId" | "reservedMicros"
>;

export function newReservation(input: NewSpendEntry): NewSpendEntry {
  if (!Number.isSafeInteger(input.reservedMicros) || input.reservedMicros <= 0)
    throw validation("A reservation must be more than zero", { field: "maxUsd" });
  return input;
}

/** Settles once: a repeated call changes nothing. Cost is what the provider's usage measured, never model text. */
export function settle(
  e: SpendEntry,
  costMicros: Micros,
  now: Date,
): { value: SpendEntry; changed: boolean } {
  if (e.settledAt) return { value: e, changed: false };
  return { value: { ...e, costMicros: Math.max(0, Math.round(costMicros)), settledAt: now }, changed: true };
}

/** What a day's ledger counts for one entry: the measured cost once settled, the whole reservation until then. */
export const countedMicros = (e: Pick<SpendEntry, "costMicros" | "reservedMicros">): Micros =>
  e.costMicros ?? e.reservedMicros;
