import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { at, itemsOf, World } from "./helpers/world.js";

describe("audit log", () => {
  let w: World;
  beforeAll(async () => {
    w = await World.boot();
  });
  afterAll(() => w.close());

  const project = (ws: string, slug: string, user = "alex") =>
    w.call("POST", "/v1/projects", { workspaceId: ws, user }, { slug, name: slug });
  const actions = (body: unknown) => itemsOf<unknown>(body).map((x) => at(x, "resourceId"));

  it("lists newest first, with the fields of the record", async () => {
    const ws = await w.workspace();
    const a = await project(ws, "a");
    const b = await project(ws, "b");
    const res = await w.call("GET", "/v1/audit?actor=user:alex", { workspaceId: ws });
    expect(res.status).toBe(200);
    expect(actions(res.body)).toEqual([at(b.body, "id"), at(a.body, "id")]);
    expect(itemsOf(res.body)[0]).toMatchObject({
      actor: "user:alex",
      action: "project.create",
      resourceType: "project",
      outcome: "SUCCEEDED",
      metadata: { slug: "b" },
    });
  });

  it("filters by actor, outcome and correlation id, and rejects unknown filters", async () => {
    const ws = await w.workspace();
    const admin = { workspaceId: ws };
    await project(ws, "a", "alex");
    const b = await project(ws, "b", "sam");
    const bySam = await w.call("GET", "/v1/audit?actor=user:sam", admin);
    expect(actions(bySam.body)).toEqual([at(b.body, "id")]);
    const correlationId = String(at(itemsOf(bySam.body)[0], "correlationId"));
    const byId = await w.call("GET", `/v1/audit?correlationId=${correlationId}`, admin);
    expect(actions(byId.body)).toEqual([at(b.body, "id")]);
    expect(itemsOf((await w.call("GET", "/v1/audit?outcome=FAILED", admin)).body)).toEqual([]);
    for (const bad of ["outcome=NOPE", "x=1", "actor="])
      expect((await w.call("GET", `/v1/audit?${bad}`, admin)).status).toBe(400);
  });

  it("is for admins and tech leads only", async () => {
    const ws = await w.workspace();
    for (const role of ["admin", "tech_lead"] as const)
      expect((await w.call("GET", "/v1/audit", { workspaceId: ws, roles: [role] })).status).toBe(200);
    for (const role of ["product_owner", "developer", "release_owner", "platform_owner", "viewer"] as const)
      expect((await w.call("GET", "/v1/audit", { workspaceId: ws, roles: [role] })).status).toBe(403);
    expect((await w.call("GET", "/v1/audit")).status).toBe(401);
  });

  it("never shows another tenant's records (decoy)", async () => {
    const mine = await w.workspace();
    const theirs = await w.workspace();
    await project(theirs, "secret", "eve");
    const res = await w.call("GET", "/v1/audit?actor=user:eve", { workspaceId: mine });
    expect(itemsOf(res.body)).toEqual([]);
  });
});
