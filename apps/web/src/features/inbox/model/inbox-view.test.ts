import type { Approval } from "@nexus/contracts";
import { describe, expect, it } from "vitest";
import { toApprovalView } from "./inbox-view";

const now = Date.parse("2027-01-01T12:00:00.000Z");
const approval: Approval = {
  id: "a",
  projectId: "p",
  subjectType: "job",
  subjectId: "s",
  riskTier: "R3",
  status: "PENDING",
  action: { type: "github.push_draft_pr", title: "Fix cart", issue: 42, labels: ["a"] },
  actionHash: "f".repeat(64),
  createdAt: "2027-01-01T11:00:00.000Z",
  expiresAt: "2027-01-01T12:30:00.000Z",
  decidedAt: null,
  decidedBy: null,
  error: null,
};

describe("toApprovalView", () => {
  it("shows every field of the exact action being approved", () => {
    const view = toApprovalView(approval, now);
    expect(view.title).toBe("Fix cart");
    expect(view.fields).toEqual([
      ["type", "github.push_draft_pr"],
      ["title", "Fix cart"],
      ["issue", "42"],
      ["labels", '["a"]'],
    ]);
    expect(view.age).toBe("1 h");
    expect(view.expired).toBe(false);
  });

  it("falls back to the action type for a title and marks a lapsed approval", () => {
    const view = toApprovalView({ ...approval, action: { type: "release" } }, now + 60 * 60_000);
    expect(view.title).toBe("release");
    expect(view.expired).toBe(true);
  });
});
