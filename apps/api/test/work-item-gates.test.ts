import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Role } from "../src/shared/domain/principal.js";
import { at, World } from "./helpers/world.js";

describe("work item gates", () => {
  let w: World;
  beforeAll(async () => {
    w = await World.boot();
  });
  afterAll(() => w.close());

  async function item(riskTier = "R2", stage?: string) {
    const ws = await w.workspace();
    const admin = { workspaceId: ws };
    const project = await w.call("POST", "/v1/projects", admin, { slug: "shop", name: "Shop" });
    const created = await w.call("POST", "/v1/work-items", admin, {
      projectId: at(project.body, "id"),
      title: "Export as CSV",
      riskTier,
    });
    const id = String(at(created.body, "id"));
    // Agent stages have no mover until the runner exists, so a test places the item there directly.
    if (stage) await w.sql`UPDATE work_items SET stage = ${stage} WHERE id = ${id}::uuid`;
    return { ws, id };
  }
  const decide = (ws: string, id: string, stage: string, roles: Role[] = ["admin"], decision = "approve") =>
    w.call("POST", `/v1/work-items/${id}/gate`, { workspaceId: ws, roles }, { stage, decision });
  const stageOf = async (ws: string, id: string) =>
    at((await w.call("GET", `/v1/work-items/${id}`, { workspaceId: ws })).body, "stage");

  it("moves past a gate and records the approval that did it, with an audit record", async () => {
    const { ws, id } = await item();
    const res = await decide(ws, id, "intake", ["product_owner"]);
    expect(res.status).toBe(200);
    expect(at(res.body, "stage")).toBe("triage");
    const rows = await w.sql<{ from_stage: string; to_stage: string; status: string }[]>`
      SELECT t.from_stage, t.to_stage, a.status FROM work_item_transitions t
      JOIN approvals a ON a.id::text = t.source_id AND t.source_kind = 'approval'
      WHERE t.work_item_id = ${id}::uuid`;
    expect(rows).toEqual([{ from_stage: "intake", to_stage: "triage", status: "APPROVED" }]);
    const audit = await w.sql<{ n: bigint }[]>`SELECT count(*) AS n FROM audit_records
      WHERE workspace_id = ${ws}::uuid AND action = 'work_item.move' AND resource_id = ${id}`;
    expect(audit[0]?.n).toBe(1n);
  });

  it.each([
    ["intake", "product_owner", "triage"],
    ["plan", "tech_lead", "build"],
    ["accept", "product_owner", "merge"],
    ["merge", "tech_lead", "release"],
    ["release", "release_owner", "live"],
  ] as const)("the %s gate belongs to %s (and admin)", async (stage, owner, next) => {
    const { ws, id } = await item("R2", stage);
    const everyone: Role[] = [
      "tech_lead",
      "product_owner",
      "developer",
      "release_owner",
      "platform_owner",
      "viewer",
    ];
    for (const role of everyone.filter((r) => r !== owner))
      expect((await decide(ws, id, stage, [role])).status).toBe(403);
    expect(at((await decide(ws, id, stage, [owner])).body, "stage")).toBe(next);
  });

  it("R3 and R4 gates are the tech lead's or an admin's, whatever the gate", async () => {
    const { ws, id } = await item("R3");
    expect((await decide(ws, id, "intake", ["product_owner"])).status).toBe(403);
    expect((await decide(ws, id, "intake", ["tech_lead"])).status).toBe(200);
  });

  it("only acceptance can be sent back, and it goes to build; a second acceptance works", async () => {
    const { ws, id } = await item("R2", "plan");
    expect((await decide(ws, id, "plan", ["admin"], "reject")).status).toBe(409);
    await w.sql`UPDATE work_items SET stage = 'accept' WHERE id = ${id}::uuid`;
    expect(at((await decide(ws, id, "accept", ["admin"], "reject")).body, "stage")).toBe("build");
    await w.sql`UPDATE work_items SET stage = 'accept' WHERE id = ${id}::uuid`;
    expect(at((await decide(ws, id, "accept")).body, "stage")).toBe("merge");
  });

  it("refuses a stale screen, an agent stage, and an R4 merge without a second approver", async () => {
    const { ws, id } = await item();
    await decide(ws, id, "intake");
    expect((await decide(ws, id, "intake")).status).toBe(409);
    expect((await decide(ws, id, "triage")).status).toBe(409);
    const r4 = await item("R4", "merge");
    const res = await decide(r4.ws, r4.id, "merge");
    expect(at(res.body, "error.message")).toContain("second approver");
    expect(await stageOf(r4.ws, r4.id)).toBe("merge");
  });

  it("an engaged emergency stop blocks approving and leaves nothing behind", async () => {
    const { ws, id } = await item();
    await w.call("PUT", "/v1/governance/emergency-stop", { workspaceId: ws }, { engaged: true });
    expect(at((await decide(ws, id, "intake")).body, "error.code")).toBe("EMERGENCY_STOP");
    expect(await stageOf(ws, id)).toBe("intake");
    const left = await w.sql<{ n: bigint }[]>`SELECT count(*) AS n FROM approvals
      WHERE workspace_id = ${ws}::uuid`;
    expect(left[0]?.n).toBe(0n);
  });

  it("cannot decide another tenant's gate (decoy), and history is append-only", async () => {
    const theirs = await item();
    const mine = await w.workspace();
    expect((await decide(mine, theirs.id, "intake")).status).toBe(404);
    expect(await stageOf(theirs.ws, theirs.id)).toBe("intake");
    await decide(theirs.ws, theirs.id, "intake");
    await expect(
      w.sql`DELETE FROM work_item_transitions WHERE work_item_id = ${theirs.id}::uuid`,
    ).rejects.toThrow(/append-only/);
  });
});
