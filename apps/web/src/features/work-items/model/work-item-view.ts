import type { Stage, WorkItem } from "@nexus/contracts";

export const STAGES: readonly { id: Stage; name: string; owner: string; gate: boolean }[] = [
  { id: "intake", name: "Intake", owner: "Product owner", gate: true },
  { id: "triage", name: "Triage", owner: "Triage agent", gate: false },
  { id: "plan", name: "Plan", owner: "Planner, tech lead", gate: true },
  { id: "build", name: "Build", owner: "Builder agents", gate: false },
  { id: "verify", name: "Verify", owner: "Reviewer, Validator, CI", gate: false },
  { id: "accept", name: "Accept", owner: "Product owner", gate: true },
  { id: "merge", name: "Merge", owner: "Code owner", gate: true },
  { id: "release", name: "Release", owner: "Release owner", gate: true },
  { id: "live", name: "Live", owner: "Monitoring", gate: false },
];

const stageOf = (id: Stage) => STAGES.find((s) => s.id === id) ?? STAGES[0];

/** "now", "38 min", "2 h 10 min", "1 d 2 h": the design's age format. */
export function ageLabel(createdAt: string, now: number): string {
  const minutes = Math.max(0, Math.floor((now - Date.parse(createdAt)) / 60_000));
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return minutes % 60 === 0 ? `${hours} h` : `${hours} h ${minutes % 60} min`;
  const days = Math.floor(hours / 24);
  return hours % 24 === 0 ? `${days} d` : `${days} d ${hours % 24} h`;
}

export type WorkItemRow = {
  id: string;
  href: string;
  title: string;
  riskTier: WorkItem["riskTier"];
  stage: Stage;
  stageName: string;
  /** A gate waits for a person; any other stage is the agents'. */
  waitsFor: "human" | "agent";
  owner: string;
  age: string;
};

export function toRow(item: WorkItem, now: number): WorkItemRow {
  const stage = stageOf(item.stage);
  return {
    id: item.id,
    href: `/work-items/${item.id}`,
    title: item.title,
    riskTier: item.riskTier,
    stage: item.stage,
    stageName: stage?.name ?? item.stage,
    waitsFor: stage?.gate ? "human" : "agent",
    owner: stage?.owner ?? "",
    age: ageLabel(item.createdAt, now),
  };
}

export type StageFilter = { id: Stage | null; label: string; count: number; on: boolean };

/** "All" plus one chip per stage that has work, in line order. */
export function stageFilters(items: readonly WorkItem[], selected: Stage | null): StageFilter[] {
  const chips: StageFilter[] = [{ id: null, label: "All", count: items.length, on: selected === null }];
  for (const s of STAGES) {
    const count = items.filter((i) => i.stage === s.id).length;
    if (count > 0 || selected === s.id) chips.push({ id: s.id, label: s.name, count, on: selected === s.id });
  }
  return chips;
}

export type StageStep = { id: Stage; name: string; owner: string; state: "done" | "current" | "ahead" };

export function stageLine(current: Stage): StageStep[] {
  const at = STAGES.findIndex((s) => s.id === current);
  return STAGES.map((s, i) => ({
    id: s.id,
    name: s.name,
    owner: s.owner,
    state: i < at ? "done" : i === at ? "current" : "ahead",
  }));
}
