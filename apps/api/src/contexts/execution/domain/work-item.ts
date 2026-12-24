import { conflict, validation } from "../../../shared/domain/errors.js";

/** The line a work item moves along, in order. */
export const STAGES = [
  "intake",
  "triage",
  "plan",
  "build",
  "verify",
  "accept",
  "merge",
  "release",
  "live",
] as const;
export type Stage = (typeof STAGES)[number];

/** R1 labels and layout, R2 a small feature in one module, R3 data model and core logic, R4 payments, security, migrations. */
export const RISK_TIERS = ["R1", "R2", "R3", "R4"] as const;
export type RiskTier = (typeof RISK_TIERS)[number];

/**
 * What recorded event moved the item (AGENTS.md 5.3): an approval decision, a rule applied by policy, or a fact
 * reported by the runner, CI or GitHub. `id` is that record's id; model text is never a source.
 */
export const SOURCE_KINDS = ["approval", "policy", "runner", "ci", "github"] as const;
export type SourceKind = (typeof SOURCE_KINDS)[number];
export type SourceEvent = { readonly kind: SourceKind; readonly id: string };

export type Transition = {
  readonly from: Stage;
  readonly to: Stage;
  readonly source: SourceEvent;
  readonly at: Date;
};

export type WorkItem = {
  readonly id: string;
  readonly workspaceId: string;
  readonly projectId: string;
  readonly title: string;
  readonly riskTier: RiskTier;
  readonly stage: Stage;
  readonly history: readonly Transition[];
  readonly createdAt: Date;
};

export type NewWorkItem = Pick<WorkItem, "workspaceId" | "projectId" | "title" | "riskTier">;

export function newWorkItem(input: NewWorkItem): NewWorkItem & Pick<WorkItem, "stage" | "history"> {
  const title = input.title.trim();
  if (title.length < 1 || title.length > 200)
    throw validation("A title is 1 to 200 characters", { field: "title" });
  if (!RISK_TIERS.includes(input.riskTier)) throw validation("Unknown risk tier", { field: "riskTier" });
  return { ...input, title, stage: "intake", history: [] };
}

/** Rework: a failed verification or a rejected acceptance sends the item back to Build. Nothing else goes back. */
const REWORK: Partial<Record<Stage, Stage>> = { verify: "build", accept: "build" };

export function nextStages(stage: Stage): readonly Stage[] {
  const forward = STAGES[STAGES.indexOf(stage) + 1];
  const back = REWORK[stage];
  return [...(forward ? [forward] : []), ...(back ? [back] : [])];
}

/** Stages a person owns: the item waits there for a decision. */
const GATES: ReadonlySet<Stage> = new Set(["intake", "plan", "accept", "merge", "release"]);
export const isGate = (stage: Stage): boolean => GATES.has(stage);

/** Gates that policy may pass without a person, by risk tier: plan and merge for R1 and R2 only. */
const POLICY_MAY_PASS: Partial<Record<Stage, readonly RiskTier[]>> = {
  plan: ["R1", "R2"],
  merge: ["R1", "R2"],
};

/** Which kinds of recorded event may move this item from where it is to `to`. */
export function allowedSources(item: Pick<WorkItem, "stage" | "riskTier">, to: Stage): readonly SourceKind[] {
  if (!isGate(item.stage)) return ["runner", "ci", "github", "policy"];
  const forward = STAGES.indexOf(to) > STAGES.indexOf(item.stage);
  const byPolicy = forward && (POLICY_MAY_PASS[item.stage]?.includes(item.riskTier) ?? false);
  return byPolicy ? ["approval", "policy"] : ["approval"];
}

/** The only way a work item changes stage. Illegal moves and moves without the right recorded event are refused. */
export function transition(item: WorkItem, to: Stage, source: SourceEvent, now: Date): WorkItem {
  if (!nextStages(item.stage).includes(to))
    throw conflict(`A work item cannot move from ${item.stage} to ${to}`, { from: item.stage, to });
  if (source.id.trim() === "")
    throw validation("A transition needs its source event", { field: "source.id" });
  if (!allowedSources(item, to).includes(source.kind))
    throw conflict(
      isGate(item.stage)
        ? `Leaving ${item.stage} needs a person's decision for ${item.riskTier}`
        : `Leaving ${item.stage} needs a runner, CI, GitHub or policy event, not an approval`,
      { from: item.stage, to, source: source.kind },
    );
  return { ...item, stage: to, history: [...item.history, { from: item.stage, to, source, at: now }] };
}
