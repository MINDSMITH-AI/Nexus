import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { at, itemsOf, World } from "./helpers/world.js";

describe("projects", () => {
  let w: World;
  beforeAll(async () => {
    w = await World.boot();
  });
  afterAll(() => w.close());

  it("rejects an unauthenticated caller", async () => {
    expect((await w.call("GET", "/v1/projects")).status).toBe(401);
  });

  it("creates, lists and audits; a duplicate slug is a conflict; a viewer can read but not write", async () => {
    const ws = await w.workspace();
    const admin = { workspaceId: ws };
    const created = await w.call("POST", "/v1/projects", admin, { slug: "shop", name: "Shop" });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ slug: "shop", workspaceId: ws, archivedAt: null });

    expect((await w.call("POST", "/v1/projects", admin, { slug: "shop", name: "Again" })).status).toBe(409);
    expect((await w.call("POST", "/v1/projects", admin, { slug: "Bad Slug", name: "x" })).status).toBe(400);
    expect((await w.call("POST", "/v1/projects", admin, { slug: "x", name: "x", extra: 1 })).status).toBe(
      400,
    );

    const viewer = { workspaceId: ws, roles: ["viewer" as const] };
    expect(itemsOf((await w.call("GET", "/v1/projects", viewer)).body)).toHaveLength(1);
    expect((await w.call("POST", "/v1/projects", viewer, { slug: "nope", name: "Nope" })).status).toBe(403);

    const audit = await w.sql<
      { action: string }[]
    >`SELECT action FROM audit_records WHERE workspace_id = ${ws}::uuid ORDER BY occurred_at`;
    expect(audit.map((a) => a.action)).toEqual(["workspace.create", "project.create"]);
  });

  it("never shows or touches another tenant's project (decoy)", async () => {
    const a = await w.workspace();
    const b = await w.workspace();
    const secret = await w.call(
      "POST",
      "/v1/projects",
      { workspaceId: b },
      { slug: "secret", name: "Secret" },
    );

    expect(itemsOf((await w.call("GET", "/v1/projects", { workspaceId: a })).body)).toEqual([]);
    const archive = await w.call("POST", `/v1/projects/${String(at(secret.body, "id"))}/archive`, {
      workspaceId: a,
    });
    expect(archive.status).toBe(404);
    const still = await w.call("GET", "/v1/projects", { workspaceId: b });
    expect(itemsOf<Record<string, unknown>>(still.body)[0]).toMatchObject({
      slug: "secret",
      archivedAt: null,
    });
  });

  it("archives idempotently and records it once", async () => {
    const ws = await w.workspace();
    const p = await w.call("POST", "/v1/projects", { workspaceId: ws }, { slug: "old", name: "Old" });
    const first = await w.call("POST", `/v1/projects/${String(at(p.body, "id"))}/archive`, {
      workspaceId: ws,
    });
    const second = await w.call("POST", `/v1/projects/${String(at(p.body, "id"))}/archive`, {
      workspaceId: ws,
    });
    expect(first.status).toBe(200);
    expect(at(second.body, "archivedAt")).toBe(at(first.body, "archivedAt"));
    const n = await w.sql<
      { count: bigint }[]
    >`SELECT count(*) FROM audit_records WHERE workspace_id = ${ws}::uuid AND action = 'project.archive'`;
    expect(Number(n[0]?.count)).toBe(1);
  });

  it("a project cannot move to another workspace (database trigger)", async () => {
    const a = await w.workspace();
    const b = await w.workspace();
    const p = await w.call("POST", "/v1/projects", { workspaceId: a }, { slug: "fixed", name: "Fixed" });
    await expect(
      w.prisma.client
        .$executeRaw`UPDATE projects SET workspace_id = ${b}::uuid WHERE id = ${String(at(p.body, "id"))}::uuid`,
    ).rejects.toThrow(/cannot move/);
  });
});
