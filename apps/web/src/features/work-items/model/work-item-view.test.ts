import type { WorkItem } from "@nexus/contracts";
import { describe, expect, it } from "vitest";
import { ageLabel, stageFilters, stageLine, toRow } from "./work-item-view";

const NOW = Date.parse("2026-12-24T12:00:00Z");
const item = (over: Partial<WorkItem> = {}): WorkItem => ({
  id: "0199b3c2-0000-7000-8000-000000000001",
  workspaceId: "0199b3c2-0000-7000-8000-000000000002",
  projectId: "0199b3c2-0000-7000-8000-000000000003",
  title: "Reject duplicate line numbers",
  riskTier: "R2",
  stage: "build",
  createdAt: "2026-12-24T11:22:00Z",
  ...over,
});

describe("ageLabel", () => {
  it.each([
    ["2026-12-24T11:59:40Z", "now"],
    ["2026-12-24T11:22:00Z", "38 min"],
    ["2026-12-24T10:00:00Z", "2 h"],
    ["2026-12-24T09:50:00Z", "2 h 10 min"],
    ["2026-12-23T10:00:00Z", "1 d 2 h"],
    ["2026-12-22T12:00:00Z", "2 d"],
    ["2026-12-24T12:05:00Z", "now"], // a clock slightly ahead never shows a negative age
  ])("%s is %s", (createdAt, label) => {
    expect(ageLabel(createdAt, NOW)).toBe(label);
  });
});

describe("toRow", () => {
  it("names the stage and who it waits for", () => {
    expect(toRow(item(), NOW)).toMatchObject({
      href: "/work-items/0199b3c2-0000-7000-8000-000000000001",
      stageName: "Build",
      waitsFor: "agent",
      owner: "Builder agents",
      age: "38 min",
    });
    expect(toRow(item({ stage: "accept" }), NOW)).toMatchObject({
      waitsFor: "human",
      owner: "Product owner",
    });
  });
});

describe("stageFilters", () => {
  it("offers All and only the stages that hold work, in line order", () => {
    const items = [item({ stage: "verify" }), item({ stage: "intake" }), item({ stage: "verify" })];
    expect(stageFilters(items, null).map((f) => [f.label, f.count, f.on])).toEqual([
      ["All", 3, true],
      ["Intake", 1, false],
      ["Verify", 2, false],
    ]);
  });

  it("keeps the selected stage visible even when it empties", () => {
    expect(stageFilters([item({ stage: "intake" })], "merge").map((f) => [f.label, f.count, f.on])).toEqual([
      ["All", 1, false],
      ["Intake", 1, false],
      ["Merge", 0, true],
    ]);
  });
});

describe("stageLine", () => {
  it("marks what is behind, where it is and what is ahead", () => {
    const line = stageLine("plan");
    expect(line).toHaveLength(9);
    expect(line.map((s) => s.state).slice(0, 4)).toEqual(["done", "done", "current", "ahead"]);
  });
});
