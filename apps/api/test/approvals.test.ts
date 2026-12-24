import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  CompleteApprovalUseCase,
  ExpireDueApprovalsUseCase,
  RequestApprovalUseCase,
} from "../src/contexts/governance/application/approvals.use-cases.js";
import { at, itemsOf, World } from "./helpers/world.js";

describe("approvals", () => {
  let w: World;
  beforeAll(async () => {
    w = await World.boot();
  });
  afterAll(() => w.close());

  const action = { type: "github.push_draft_pr", repo: "acme/web", issue: 42, title: "Fix cart" };
  const request = (workspaceId: string, over: Record<string, unknown> = {}) =>
    w.get(RequestApprovalUseCase).execute({
      workspaceId,
      projectId: randomUUID(),
      subjectType: "job",
      subjectId: randomUUID(),
      riskTier: "R2",
      action,
      ttlMs: 15 * 60_000,
      correlationId: randomUUID(),
      ...over,
    });
  const approver = (workspaceId: string) => ({ workspaceId, user: "alex", roles: ["tech_lead" as const] });

  it("asking twice for the same action returns the same approval and records one request", async () => {
    const ws = await w.workspace();
    const subjectId = randomUUID();
    const a = await request(ws, { subjectId });
    const b = await request(ws, { subjectId });
    expect(b.id).toBe(a.id);
    const n = await w.sql<
      { count: bigint }[]
    >`SELECT count(*) FROM audit_records WHERE workspace_id = ${ws}::uuid AND action = 'approval.request'`;
    expect(Number(n[0]?.count)).toBe(1);
  });

  it("an approver approves with the hash they saw; the decision is audited with who", async () => {
    const ws = await w.workspace();
    const a = await request(ws);
    const listed = await w.call("GET", "/v1/approvals?status=PENDING", approver(ws));
    expect(at(listed.body, "items")).toHaveLength(1);

    const r = await w.call("POST", `/v1/approvals/${a.id}/decision`, approver(ws), {
      decision: "approve",
      actionHash: a.actionHash,
    });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ status: "APPROVED", decidedBy: "user:alex" });
    const audit = await w.sql<
      { action: string; actor: string }[]
    >`SELECT action, actor FROM audit_records WHERE resource_id = ${a.id}::text ORDER BY occurred_at`;
    expect(audit.map((x) => x.action)).toEqual(["approval.request", "approval.approve"]);
    expect(audit[1]?.actor).toBe("user:alex");

    const again = await w.call("POST", `/v1/approvals/${a.id}/decision`, approver(ws), {
      decision: "deny",
      actionHash: a.actionHash,
    });
    expect(again.status).toBe(409);
  });

  it("refuses a hash that isn't what was shown, and a viewer can't decide", async () => {
    const ws = await w.workspace();
    const a = await request(ws);
    const bad = await w.call("POST", `/v1/approvals/${a.id}/decision`, approver(ws), {
      decision: "approve",
      actionHash: "0".repeat(64),
    });
    expect(bad.status).toBe(409);
    const viewer = { workspaceId: ws, roles: ["viewer" as const] };
    expect(
      (
        await w.call("POST", `/v1/approvals/${a.id}/decision`, viewer, {
          decision: "approve",
          actionHash: a.actionHash,
        })
      ).status,
    ).toBe(403);
    expect(itemsOf((await w.call("GET", "/v1/approvals?status=PENDING", approver(ws))).body)).toHaveLength(1);
  });

  it("while the emergency stop is engaged an approve is refused but a deny goes through", async () => {
    const ws = await w.workspace();
    const a = await request(ws);
    const b = await request(ws);
    await w.call("PUT", "/v1/governance/emergency-stop", { workspaceId: ws }, { engaged: true });
    const approve = await w.call("POST", `/v1/approvals/${a.id}/decision`, approver(ws), {
      decision: "approve",
      actionHash: a.actionHash,
    });
    expect(approve.status).toBe(409);
    expect(at(approve.body, "error.code")).toBe("EMERGENCY_STOP");
    const deny = await w.call("POST", `/v1/approvals/${b.id}/decision`, approver(ws), {
      decision: "deny",
      actionHash: b.actionHash,
    });
    expect(at(deny.body, "status")).toBe("DENIED");
    const denyAudit = await w.sql<
      { outcome: string }[]
    >`SELECT outcome FROM audit_records WHERE resource_id = ${b.id}::text AND action = 'approval.deny'`;
    expect(denyAudit[0]?.outcome).toBe("DENIED");
  });

  it("an expired approval can't be approved: it becomes EXPIRED and says so", async () => {
    const ws = await w.workspace();
    const a = await request(ws, { ttlMs: 1 });
    await new Promise((r) => setTimeout(r, 20));
    const r = await w.call("POST", `/v1/approvals/${a.id}/decision`, approver(ws), {
      decision: "approve",
      actionHash: a.actionHash,
    });
    expect(r.status).toBe(409);
    const list = await w.call("GET", "/v1/approvals?status=EXPIRED", approver(ws));
    expect(at(list.body, "items")).toHaveLength(1); // the expiry was committed even though the call failed
  });

  it("the sweep expires pending approvals past their lifetime and leaves decided ones", async () => {
    const ws = await w.workspace();
    const stale = await request(ws, { ttlMs: 1 });
    const live = await request(ws);
    await new Promise((r) => setTimeout(r, 20));
    expect(await w.get(ExpireDueApprovalsUseCase).execute()).toBeGreaterThanOrEqual(1);
    const all = await w.call("GET", "/v1/approvals", approver(ws));
    const byId = Object.fromEntries(
      (at(all.body, "items") as { id: string; status: string }[]).map((x) => [x.id, x.status]),
    );
    expect(byId[stale.id]).toBe("EXPIRED");
    expect(byId[live.id]).toBe("PENDING");
  });

  it("the system records the outcome of an approved action once", async () => {
    const ws = await w.workspace();
    const a = await request(ws);
    const complete = w.get(CompleteApprovalUseCase);
    await expect(
      complete.execute({
        workspaceId: ws,
        approvalId: a.id,
        outcome: { ok: true, result: { pr: 7 } },
        correlationId: "c",
      }),
    ).rejects.toMatchObject({ kind: "conflict" });
    await w.call("POST", `/v1/approvals/${a.id}/decision`, approver(ws), {
      decision: "approve",
      actionHash: a.actionHash,
    });
    const done = await complete.execute({
      workspaceId: ws,
      approvalId: a.id,
      outcome: { ok: true, result: { pr: 7 } },
      correlationId: "c",
    });
    expect(done).toMatchObject({ status: "EXECUTED", result: { pr: 7 } });
    await expect(
      complete.execute({
        workspaceId: ws,
        approvalId: a.id,
        outcome: { ok: false, error: "x" },
        correlationId: "c",
      }),
    ).rejects.toMatchObject({ kind: "conflict" });
  });

  it("another tenant can neither see nor decide it (decoy)", async () => {
    const owner = await w.workspace();
    const decoy = await w.workspace();
    const a = await request(owner);
    expect(itemsOf((await w.call("GET", "/v1/approvals", approver(decoy))).body)).toEqual([]);
    const r = await w.call("POST", `/v1/approvals/${a.id}/decision`, approver(decoy), {
      decision: "approve",
      actionHash: a.actionHash,
    });
    expect(r.status).toBe(404);
    const still = await w.call("GET", "/v1/approvals?status=PENDING", approver(owner));
    expect(at(still.body, "items")).toHaveLength(1);
  });
  it("accepts the design's top tier R4, and the database refuses the retired R0", async () => {
    const ws = await w.workspace();
    const a = await request(ws, { riskTier: "R4" });
    expect(a.riskTier).toBe("R4");
    await expect(w.sql`UPDATE approvals SET risk_tier = 'R0' WHERE id = ${a.id}::uuid`).rejects.toThrow(
      /approvals_risk_valid/,
    );
  });

  it("R3 and R4 are decided by a tech lead or admin; other deciding roles are refused and nothing changes", async () => {
    const ws = await w.workspace();
    for (const riskTier of ["R3", "R4"] as const) {
      const a = await request(ws, { riskTier, subjectId: randomUUID() });
      const body = { decision: "approve", actionHash: a.actionHash };
      for (const role of ["product_owner", "developer", "release_owner", "platform_owner"] as const)
        expect(
          (await w.call("POST", `/v1/approvals/${a.id}/decision`, { workspaceId: ws, roles: [role] }, body))
            .status,
        ).toBe(403);
      const pending = await w.call("GET", "/v1/approvals?status=PENDING", approver(ws));
      expect(itemsOf(pending.body).map((x) => at(x, "id"))).toContain(a.id);
      expect((await w.call("POST", `/v1/approvals/${a.id}/decision`, approver(ws), body)).status).toBe(200);
    }
  });

  it("a developer decides an R2 approval", async () => {
    const ws = await w.workspace();
    const a = await request(ws, { riskTier: "R2" });
    const r = await w.call(
      "POST",
      `/v1/approvals/${a.id}/decision`,
      { workspaceId: ws, roles: ["developer"] },
      { decision: "deny", actionHash: a.actionHash },
    );
    expect(r.status).toBe(200);
  });
});
