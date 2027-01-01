import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { RunNextJobUseCase } from "../src/contexts/execution/application/run-next-job.use-case.js";
import { RUNNER, type Runner } from "../src/contexts/execution/domain/runner.js";
import { FakeRunner } from "../src/contexts/execution/infrastructure/fake-runner.js";
import { at, itemsOf, World } from "./helpers/world.js";

describe("runs", () => {
  let w: World;
  beforeAll(async () => {
    w = await World.boot();
  });
  afterAll(() => w.close());
  afterEach(() => vi.restoreAllMocks());

  const runner = new FakeRunner();
  const runNext = (r: Runner | null = runner) => w.get(RunNextJobUseCase).execute(r);

  async function item(stage = "build") {
    const ws = await w.workspace();
    const admin = { workspaceId: ws };
    const project = await w.call("POST", "/v1/projects", admin, { slug: "shop", name: "Shop" });
    const created = await w.call("POST", "/v1/work-items", admin, {
      projectId: at(project.body, "id"),
      title: "Export; rm -rf /",
      riskTier: "R2",
    });
    const id = String(at(created.body, "id"));
    await w.sql`UPDATE work_items SET stage = ${stage} WHERE id = ${id}::uuid`;
    return { ws, id, admin };
  }
  const start = (ws: string, id: string, key = randomUUID(), roles: ["admin"] | ["viewer"] = ["admin"]) =>
    w.call("POST", `/v1/work-items/${id}/runs`, { workspaceId: ws, roles }, { idempotencyKey: key });
  const stageOf = async (ws: string, id: string) =>
    at((await w.call("GET", `/v1/work-items/${id}`, { workspaceId: ws })).body, "stage");
  const runs = async (ws: string) =>
    itemsOf<unknown>((await w.call("GET", "/v1/runs", { workspaceId: ws })).body);
  const spend = (ws: string) =>
    w.sql<{ cost_micros: bigint | null }[]>`SELECT cost_micros FROM spend_entries
      WHERE workspace_id = ${ws}::uuid`;

  it("runs a build: fixed argv, reserve then settle, and the runner's result moves the item", async () => {
    const { ws, id } = await item();
    const res = await start(ws, id);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ kind: "build", state: "queued" });
    expect(at(res.body, "argv")).toEqual(["nexus-agent", "build", "--work-item", id]);

    expect(await runNext()).toBe(String(at(res.body, "id")));
    expect((await runs(ws))[0]).toMatchObject({ state: "succeeded" });
    expect(await stageOf(ws, id)).toBe("verify");
    expect(await spend(ws)).toEqual([{ cost_micros: 0n }]);
    const source = await w.sql<{ source_kind: string; source_id: string }[]>`
      SELECT source_kind, source_id FROM work_item_transitions WHERE work_item_id = ${id}::uuid`;
    expect(source).toEqual([{ source_kind: "runner", source_id: String(at(res.body, "id")) }]);
  });

  it("sends a failed verification back to build; a failed build stays, and can be run again", async () => {
    const verify = await item("verify");
    await start(verify.ws, verify.id);
    vi.spyOn(runner, "run").mockResolvedValueOnce({ ok: false, costUsd: 0.25 });
    await runNext();
    expect(await stageOf(verify.ws, verify.id)).toBe("build");
    expect(await spend(verify.ws)).toEqual([{ cost_micros: 250_000n }]);

    const build = await item();
    await start(build.ws, build.id);
    vi.spyOn(runner, "run").mockRejectedValueOnce(new Error("sandbox died"));
    await runNext();
    expect(await stageOf(build.ws, build.id)).toBe("build");
    expect((await runs(build.ws))[0]).toMatchObject({ state: "failed" });
    expect((await start(build.ws, build.id)).status).toBe(201); // retry
    await runNext();
    expect(await stageOf(build.ws, build.id)).toBe("verify");
  });

  it("is idempotent on the key, and allows one active run per item", async () => {
    const { ws, id } = await item();
    const key = randomUUID();
    const a = await start(ws, id, key);
    const b = await start(ws, id, key);
    expect(at(b.body, "id")).toBe(at(a.body, "id"));
    expect((await start(ws, id)).status).toBe(409);
    expect(await runs(ws)).toHaveLength(1);
    await runNext();
  });

  it("cancels a queued run, and discards the result of one cancelled while running", async () => {
    const { ws, id, admin } = await item();
    const first = await start(ws, id);
    const cancel = (jobId: unknown) => w.call("POST", `/v1/runs/${String(jobId)}/cancel`, admin);
    expect((await cancel(at(first.body, "id"))).status).toBe(200);
    expect((await cancel(at(first.body, "id"))).status).toBe(409);
    expect(await runNext()).toBeNull();

    const second = await start(ws, id);
    vi.spyOn(runner, "run").mockImplementationOnce(async () => {
      await cancel(at(second.body, "id"));
      return { ok: true, costUsd: 0.1 };
    });
    await runNext();
    expect(await stageOf(ws, id)).toBe("build");
    expect((await runs(ws))[0]).toMatchObject({ state: "cancelled" });
    expect(await spend(ws)).toEqual([{ cost_micros: 100_000n }]); // the money was spent all the same
  });

  it("emergency stop cancels queued runs and refuses new ones", async () => {
    const { ws, id, admin } = await item();
    await start(ws, id);
    await w.call("PUT", "/v1/governance/emergency-stop", admin, { engaged: true });
    expect((await runs(ws))[0]).toMatchObject({ state: "cancelled" });
    expect(at((await start(ws, id)).body, "error.code")).toBe("EMERGENCY_STOP");
    expect(await runNext()).toBeNull();
  });

  it("fails a run the budget cannot cover, without calling the runner", async () => {
    const { ws, id, admin } = await item();
    await w.call("PUT", "/v1/governance/budget", admin, { dailyCapUsd: 0.5 });
    await start(ws, id);
    const run = vi.spyOn(runner, "run");
    await runNext();
    expect(run).not.toHaveBeenCalled();
    expect((await runs(ws))[0]).toMatchObject({ state: "failed" });
    expect(String(at((await runs(ws))[0], "error"))).toContain("budget");
  });

  it("does nothing without a runner, and refuses gates, viewers and other tenants", async () => {
    const { ws, id } = await item();
    await start(ws, id);
    expect(await runNext(null)).toBeNull();
    expect((await runs(ws))[0]).toMatchObject({ state: "queued" });
    await runNext();

    const gate = await item("plan");
    expect((await start(gate.ws, gate.id)).status).toBe(409);
    expect((await start(gate.ws, gate.id, randomUUID(), ["viewer"])).status).toBe(403);
    const mine = await w.workspace();
    expect((await start(mine, gate.id)).status).toBe(404);
    expect(await runs(mine)).toEqual([]);
    expect(w.app.get<unknown>(RUNNER)).toBeNull(); // no runner unless configured
  });
});
