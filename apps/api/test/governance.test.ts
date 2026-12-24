import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AssertNotStoppedUseCase } from "../src/contexts/governance/application/emergency-stop.use-cases.js";
import {
  ReserveSpendUseCase,
  SettleSpendUseCase,
} from "../src/contexts/governance/application/spend.use-cases.js";
import { at, World } from "./helpers/world.js";

describe("emergency stop and budget", () => {
  let w: World;
  beforeAll(async () => {
    w = await World.boot();
  });
  afterAll(() => w.close());

  const reserve = (workspaceId: string, maxUsd: number, sourceId = randomUUID()) =>
    w
      .get(ReserveSpendUseCase)
      .execute({ workspaceId, projectId: randomUUID(), source: "AGENT_RUN", sourceId, maxUsd });

  it("starts with defaults: no stop, $20 cap, nothing spent", async () => {
    const ws = await w.workspace();
    const r = await w.call("GET", "/v1/governance", { workspaceId: ws, roles: ["viewer"] });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({
      emergencyStop: { engaged: false, changedAt: null },
      budget: { dailyCapUsd: 20, spentTodayUsd: 0, remainingUsd: 20, exhausted: false, timezone: "UTC" },
    });
  });

  it("only an admin or platform owner controls it; the change is audited once and repeating it records nothing", async () => {
    const ws = await w.workspace();
    const viewer = { workspaceId: ws, roles: ["viewer" as const] };
    const approver = { workspaceId: ws, roles: ["tech_lead" as const] };
    const platform = { workspaceId: ws, roles: ["platform_owner" as const] };
    expect((await w.call("GET", "/v1/governance", platform)).status).toBe(200);
    expect((await w.call("PUT", "/v1/governance/emergency-stop", viewer, { engaged: true })).status).toBe(
      403,
    );
    expect((await w.call("PUT", "/v1/governance/emergency-stop", approver, { engaged: true })).status).toBe(
      403,
    );

    const on = await w.call("PUT", "/v1/governance/emergency-stop", { workspaceId: ws }, { engaged: true });
    expect(at(on.body, "emergencyStop.engaged")).toBe(true);
    await w.call("PUT", "/v1/governance/emergency-stop", { workspaceId: ws }, { engaged: true });
    const off = await w.call("PUT", "/v1/governance/emergency-stop", { workspaceId: ws }, { engaged: false });
    expect(at(off.body, "emergencyStop.engaged")).toBe(false);

    const audit = await w.sql<
      { action: string }[]
    >`SELECT action FROM audit_records WHERE workspace_id = ${ws}::uuid AND resource_type = 'governance' ORDER BY occurred_at`;
    expect(audit.map((a) => a.action)).toEqual([
      "governance.emergency_stop.engage",
      "governance.emergency_stop.release",
    ]);
  });

  it("one workspace's stop does not stop another", async () => {
    const stopped = await w.workspace();
    const other = await w.workspace();
    await w.call("PUT", "/v1/governance/emergency-stop", { workspaceId: stopped }, { engaged: true });
    await expect(reserve(stopped, 1)).rejects.toMatchObject({ code: "EMERGENCY_STOP" });
    await expect(reserve(other, 1)).resolves.toHaveProperty("spendId");
    await expect(w.get(AssertNotStoppedUseCase).execute(stopped)).rejects.toMatchObject({
      code: "EMERGENCY_STOP",
    });
    await expect(w.get(AssertNotStoppedUseCase).execute(other)).resolves.toBeUndefined();
  });

  it("sets the daily cap in whole cents and refuses less than a cent", async () => {
    const ws = await w.workspace();
    const ok = await w.call("PUT", "/v1/governance/budget", { workspaceId: ws }, { dailyCapUsd: 12.345 });
    expect(at(ok.body, "budget.dailyCapUsd")).toBe(12.35);
    expect(
      (await w.call("PUT", "/v1/governance/budget", { workspaceId: ws }, { dailyCapUsd: 0.001 })).status,
    ).toBe(400);
  });

  it("reserves against the cap, refuses what doesn't fit, and counts the whole reservation until it settles", async () => {
    const ws = await w.workspace();
    await w.call("PUT", "/v1/governance/budget", { workspaceId: ws }, { dailyCapUsd: 10 });
    const first = await reserve(ws, 6);
    await expect(reserve(ws, 5)).rejects.toMatchObject({ code: "BUDGET_EXHAUSTED", kind: "policy" });

    const mid = await w.call("GET", "/v1/governance", { workspaceId: ws });
    expect(at(mid.body, "budget")).toMatchObject({ spentTodayUsd: 6, remainingUsd: 4 });

    await w.get(SettleSpendUseCase).execute({ workspaceId: ws, spendId: first.spendId, costUsd: 1.5 });
    await w.get(SettleSpendUseCase).execute({ workspaceId: ws, spendId: first.spendId, costUsd: 9 }); // settles once
    const after = await w.call("GET", "/v1/governance", { workspaceId: ws });
    expect(at(after.body, "budget")).toMatchObject({ spentTodayUsd: 1.5, remainingUsd: 8.5 });
    await expect(reserve(ws, 8)).resolves.toHaveProperty("spendId");
  });

  it("reserving the same source twice reserves once", async () => {
    const ws = await w.workspace();
    const sourceId = randomUUID();
    const a = await reserve(ws, 2, sourceId);
    const b = await reserve(ws, 2, sourceId);
    expect(b.spendId).toBe(a.spendId);
    const s = await w.call("GET", "/v1/governance", { workspaceId: ws });
    expect(at(s.body, "budget.spentTodayUsd")).toBe(2);
  });

  it("parallel reservations can't overshoot the cap together", async () => {
    const ws = await w.workspace();
    await w.call("PUT", "/v1/governance/budget", { workspaceId: ws }, { dailyCapUsd: 10 });
    const results = await Promise.allSettled(Array.from({ length: 8 }, () => reserve(ws, 3)));
    const ok = results.filter((r) => r.status === "fulfilled").length;
    expect(ok).toBe(3); // 3 × $3 fits in $10; the other five are refused
    const s = await w.call("GET", "/v1/governance", { workspaceId: ws });
    expect(at(s.body, "budget.spentTodayUsd")).toBe(9);
  });

  it("a reservation in another workspace never counts against this one's budget", async () => {
    const a = await w.workspace();
    const b = await w.workspace();
    await w.call("PUT", "/v1/governance/budget", { workspaceId: a }, { dailyCapUsd: 5 });
    await reserve(b, 15);
    await expect(reserve(a, 5)).resolves.toHaveProperty("spendId");
  });

  it("the audit log refuses UPDATE, DELETE and TRUNCATE", async () => {
    const ws = await w.workspace();
    await expect(
      w.prisma.client.$executeRaw`UPDATE audit_records SET actor = 'x' WHERE workspace_id = ${ws}::uuid`,
    ).rejects.toThrow(/append-only/);
    await expect(
      w.prisma.client.$executeRaw`DELETE FROM audit_records WHERE workspace_id = ${ws}::uuid`,
    ).rejects.toThrow(/append-only/);
    await expect(w.prisma.client.$executeRawUnsafe(`TRUNCATE audit_records`)).rejects.toThrow(/append-only/);
  });
});
