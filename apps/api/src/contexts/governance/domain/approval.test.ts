import { describe, expect, it } from "vitest";
import type { DomainError } from "../../../shared/domain/errors.js";
import {
  canonicalJson,
  complete,
  decide,
  expire,
  hashAction,
  isDue,
  requestApproval,
  type Approval,
} from "./approval.js";

const now = new Date("2026-01-01T12:00:00Z");
const action = { type: "github.push_draft_pr", repo: "acme/web", issue: 42, title: "Fix cart" };

function pending(over: Partial<Approval> = {}): Approval {
  const draft = requestApproval(
    { workspaceId: "w", projectId: "p", subjectType: "job", subjectId: "j", riskTier: "R2", action },
    15 * 60_000,
    now,
  );
  return {
    ...draft,
    id: "a",
    createdAt: now,
    decidedAt: null,
    decidedBy: null,
    result: null,
    error: null,
    ...over,
  };
}

const input = (over: Partial<Parameters<typeof decide>[1]> = {}): Parameters<typeof decide>[1] => ({
  decision: "approve",
  actionHash: hashAction(action),
  actor: "user:u",
  now,
  stopped: false,
  ...over,
});

const code = (fn: () => unknown): string | undefined => {
  try {
    fn();
  } catch (e) {
    return (e as DomainError).code;
  }
  return undefined;
};

describe("action hash", () => {
  it("does not depend on key order and changes with any value", () => {
    expect(canonicalJson({ b: 1, a: { d: 2, c: 3 } })).toBe(canonicalJson({ a: { c: 3, d: 2 }, b: 1 }));
    expect(hashAction({ a: 1 })).not.toBe(hashAction({ a: 2 }));
    expect(hashAction(action)).toHaveLength(64);
  });
});

describe("decide", () => {
  it("approves and denies a pending approval within its lifetime, with who and when", () => {
    const a = decide(pending(), input());
    expect(a.approval).toMatchObject({ status: "APPROVED", decidedBy: "user:u", decidedAt: now });
    expect(decide(pending(), input({ decision: "deny" })).approval.status).toBe("DENIED");
  });

  it("refuses an approve while the emergency stop is engaged, but allows a deny", () => {
    expect(code(() => decide(pending(), input({ stopped: true })))).toBe("EMERGENCY_STOP");
    expect(decide(pending(), input({ stopped: true, decision: "deny" })).approval.status).toBe("DENIED");
  });

  it("refuses a hash that is not the action shown", () => {
    expect(
      code(() => decide(pending(), input({ actionHash: hashAction({ ...action, title: "other" }) }))),
    ).toBe("CONFLICT");
  });

  it("only decides once", () => {
    expect(code(() => decide(pending({ status: "APPROVED" }), input()))).toBe("CONFLICT");
    expect(code(() => decide(pending({ status: "DENIED" }), input()))).toBe("CONFLICT");
  });

  it("turns an expired approval into EXPIRED instead of deciding it", () => {
    const late = new Date(now.getTime() + 16 * 60_000);
    const r = decide(pending(), input({ now: late }));
    expect(r.expired).toBe(true);
    expect(r.approval.status).toBe("EXPIRED");
  });
});

describe("lifecycle", () => {
  it("sweeps only pending approvals past their lifetime", () => {
    const late = new Date(now.getTime() + 16 * 60_000);
    expect(isDue(pending(), late)).toBe(true);
    expect(isDue(pending(), now)).toBe(false);
    expect(isDue(pending({ status: "APPROVED" }), late)).toBe(false);
    expect(expire(pending({ status: "APPROVED" })).status).toBe("APPROVED");
  });

  it("records the outcome only for an approved action", () => {
    expect(complete(pending({ status: "APPROVED" }), { ok: true, result: { pr: 7 } })).toMatchObject({
      status: "EXECUTED",
      result: { pr: 7 },
    });
    expect(complete(pending({ status: "APPROVED" }), { ok: false, error: "GitHub 5xx" }).status).toBe(
      "FAILED",
    );
    expect(code(() => complete(pending(), { ok: true, result: {} }))).toBe("CONFLICT");
  });
});
