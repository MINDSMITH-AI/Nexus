import type { Stage, WorkItem } from "@nexus/contracts";
import { describe, expect, it } from "vitest";
import { toDashboard } from "./dashboard-view";

const item = (n: number, stage: Stage): WorkItem => ({
  id: `00000000-0000-4000-8000-00000000000${n}`,
  workspaceId: "w",
  projectId: "p",
  title: `Item ${n}`,
  riskTier: "R1",
  stage,
  createdAt: "2027-01-01T00:00:00.000Z",
});

describe("toDashboard", () => {
  it("counts open work by who it waits for; live work is neither", () => {
    const { totals } = toDashboard([item(1, "plan"), item(2, "build"), item(3, "live")]);
    expect(totals).toEqual({ open: 2, needsPerson: 1, withAgents: 1 });
  });

  it("puts all nine stages on the line, in order, with their items", () => {
    const { line } = toDashboard([item(1, "plan")]);
    expect(line.map((s) => s.name)).toEqual([
      "Intake",
      "Triage",
      "Plan",
      "Build",
      "Verify",
      "Accept",
      "Merge",
      "Release",
      "Live",
    ]);
    expect(line[2]).toMatchObject({
      count: 1,
      more: 0,
      items: [{ title: "Item 1", href: `/work-items/${item(1, "plan").id}` }],
    });
  });

  it("shows five items per stage and counts the rest", () => {
    const { line } = toDashboard([1, 2, 3, 4, 5, 6, 7].map((n) => item(n, "build")));
    expect(line[3]).toMatchObject({ count: 7, more: 2 });
    expect(line[3]?.items).toHaveLength(5);
  });
});
