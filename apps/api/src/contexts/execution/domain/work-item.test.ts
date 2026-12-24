import { describe, expect, it } from "vitest";
import {
  allowedSources,
  isGate,
  newWorkItem,
  nextStages,
  RISK_TIERS,
  SOURCE_KINDS,
  STAGES,
  transition,
  type RiskTier,
  type Stage,
  type WorkItem,
} from "./work-item.js";

const NOW = new Date("2026-12-24T10:00:00Z");

const item = (stage: Stage, riskTier: RiskTier = "R3"): WorkItem => ({
  id: "wi-1",
  workspaceId: "ws-1",
  projectId: "p-1",
  title: "Reject duplicate line numbers",
  riskTier,
  stage,
  history: [],
  createdAt: NOW,
});

const LEGAL: Record<Stage, Stage[]> = {
  intake: ["triage"],
  triage: ["plan"],
  plan: ["build"],
  build: ["verify"],
  verify: ["accept", "build"],
  accept: ["merge", "build"],
  merge: ["release"],
  release: ["live"],
  live: [],
};

describe("newWorkItem", () => {
  it("starts in intake with no history and a trimmed title", () => {
    const w = newWorkItem({ workspaceId: "ws", projectId: "p", title: "  Fix totals ", riskTier: "R2" });
    expect(w).toMatchObject({ title: "Fix totals", stage: "intake", history: [] });
  });

  it.each(["", "   ", "x".repeat(201)])("rejects the title %j", (title) => {
    expect(() => newWorkItem({ workspaceId: "ws", projectId: "p", title, riskTier: "R1" })).toThrow(
      "A title is 1 to 200 characters",
    );
  });

  it("rejects a risk tier outside R1 to R4", () => {
    expect(() =>
      newWorkItem({ workspaceId: "ws", projectId: "p", title: "t", riskTier: "R0" as RiskTier }),
    ).toThrow("Unknown risk tier");
  });
});

describe("transition", () => {
  // Every pair of stages, 81 in all: legal ones move, the rest are refused.
  for (const from of STAGES)
    for (const to of STAGES) {
      const legal = LEGAL[from].includes(to);
      it(`${from} -> ${to} is ${legal ? "legal" : "refused"}`, () => {
        expect(nextStages(from).includes(to)).toBe(legal);
        const source = { kind: isGate(from) ? "approval" : "ci", id: "evt-1" } as const;
        if (!legal) {
          expect(() => transition(item(from), to, source, NOW)).toThrow(`cannot move from ${from} to ${to}`);
          return;
        }
        const moved = transition(item(from), to, source, NOW);
        expect(moved.stage).toBe(to);
        expect(moved.history).toEqual([{ from, to, source, at: NOW }]);
      });
    }

  it("refuses a move without a source event id", () => {
    expect(() => transition(item("build"), "verify", { kind: "runner", id: " " }, NOW)).toThrow(
      "needs its source event",
    );
  });

  it("does not change the item it was given", () => {
    const before = item("build");
    transition(before, "verify", { kind: "runner", id: "run-1" }, NOW);
    expect(before.stage).toBe("build");
    expect(before.history).toEqual([]);
  });
});

describe("who may move an item out of a stage", () => {
  it("a machine event never passes a gate a person owns", () => {
    for (const stage of ["intake", "accept", "release"] as const)
      for (const riskTier of RISK_TIERS)
        for (const to of nextStages(stage)) {
          expect(allowedSources({ stage, riskTier }, to)).toEqual(["approval"]);
          for (const kind of SOURCE_KINDS.filter((k) => k !== "approval"))
            expect(() => transition(item(stage, riskTier), to, { kind, id: "e" }, NOW)).toThrow(
              "needs a person's decision",
            );
        }
  });

  it.each(["plan", "merge"] as const)("policy may pass %s for R1 and R2, never for R3 and R4", (stage) => {
    const to = nextStages(stage)[0] as Stage;
    for (const riskTier of ["R1", "R2"] as const)
      expect(transition(item(stage, riskTier), to, { kind: "policy", id: "rule-1" }, NOW).stage).toBe(to);
    for (const riskTier of ["R3", "R4"] as const)
      expect(() => transition(item(stage, riskTier), to, { kind: "policy", id: "rule-1" }, NOW)).toThrow(
        "needs a person's decision",
      );
  });

  it("a rejected acceptance returns to build only by a person's decision, whatever the tier", () => {
    for (const riskTier of RISK_TIERS) {
      expect(allowedSources({ stage: "accept", riskTier }, "build")).toEqual(["approval"]);
      expect(transition(item("accept", riskTier), "build", { kind: "approval", id: "a-1" }, NOW).stage).toBe(
        "build",
      );
    }
  });

  it("an approval is not what moves agent-owned stages", () => {
    for (const stage of ["triage", "build", "verify"] as const)
      expect(() =>
        transition(item(stage), nextStages(stage)[0] as Stage, { kind: "approval", id: "a-1" }, NOW),
      ).toThrow("not an approval");
  });
});
