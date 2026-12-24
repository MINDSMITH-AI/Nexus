import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { at, itemsOf, World } from "./helpers/world.js";

describe("work items", () => {
  let w: World;
  beforeAll(async () => {
    w = await World.boot();
  });
  afterAll(() => w.close());

  /** A tenant with one project. */
  async function tenant(slug = "shop") {
    const ws = await w.workspace();
    const project = await w.call("POST", "/v1/projects", { workspaceId: ws }, { slug, name: slug });
    return { ws, projectId: String(at(project.body, "id")) };
  }
  const body = (projectId: string, over: Record<string, unknown> = {}) => ({
    projectId,
    title: "Reject duplicate line numbers",
    riskTier: "R2",
    ...over,
  });

  it("rejects an unauthenticated caller", async () => {
    expect((await w.call("GET", "/v1/work-items")).status).toBe(401);
  });

  it("creates in intake, reads it back, lists newest first and audits the creation", async () => {
    const { ws, projectId } = await tenant();
    const admin = { workspaceId: ws };
    const first = await w.call("POST", "/v1/work-items", admin, body(projectId, { title: "  First  " }));
    expect(first.status).toBe(201);
    expect(first.body).toMatchObject({
      workspaceId: ws,
      projectId,
      title: "First",
      riskTier: "R2",
      stage: "intake",
    });
    const second = await w.call("POST", "/v1/work-items", admin, body(projectId, { riskTier: "R4" }));

    const one = await w.call("GET", `/v1/work-items/${String(at(first.body, "id"))}`, admin);
    expect(one.body).toEqual(first.body);
    const list = await w.call("GET", "/v1/work-items", admin);
    expect(itemsOf<unknown>(list.body).map((x) => at(x, "id"))).toEqual([
      at(second.body, "id"),
      at(first.body, "id"),
    ]);

    const audit = await w.sql<{ action: string; resource_id: string }[]>`
      SELECT action, resource_id FROM audit_records
      WHERE workspace_id = ${ws}::uuid AND action = 'work_item.create' ORDER BY occurred_at`;
    expect(audit.map((a) => a.resource_id)).toEqual([at(first.body, "id"), at(second.body, "id")]);
  });

  it("validates the request: unknown fields, empty or long titles, tiers outside R1 to R4", async () => {
    const { ws, projectId } = await tenant();
    const admin = { workspaceId: ws };
    for (const bad of [
      body(projectId, { extra: 1 }),
      body(projectId, { title: "   " }),
      body(projectId, { title: "x".repeat(201) }),
      body(projectId, { riskTier: "R0" }),
      body(projectId, { stage: "live" }),
      body("not-a-uuid"),
    ])
      expect((await w.call("POST", "/v1/work-items", admin, bad)).status).toBe(400);
    expect((await w.call("GET", "/v1/work-items?projectId=nope", admin)).status).toBe(400);
    expect(itemsOf((await w.call("GET", "/v1/work-items", admin)).body)).toEqual([]);
  });

  it("lets intake and planning roles and developers create; a viewer or release owner only reads", async () => {
    const { ws, projectId } = await tenant();
    for (const role of ["tech_lead", "product_owner", "developer"] as const)
      expect(
        (await w.call("POST", "/v1/work-items", { workspaceId: ws, roles: [role] }, body(projectId))).status,
      ).toBe(201);
    for (const role of ["viewer", "release_owner", "platform_owner"] as const) {
      const as = { workspaceId: ws, roles: [role] };
      expect((await w.call("POST", "/v1/work-items", as, body(projectId))).status).toBe(403);
      expect(itemsOf((await w.call("GET", "/v1/work-items", as)).body)).toHaveLength(3);
    }
  });

  it("filters by project, and refuses a missing or archived project", async () => {
    const { ws, projectId } = await tenant();
    const admin = { workspaceId: ws };
    const other = await w.call("POST", "/v1/projects", admin, { slug: "other", name: "Other" });
    const otherId = String(at(other.body, "id"));
    await w.call("POST", "/v1/work-items", admin, body(projectId));
    await w.call("POST", "/v1/work-items", admin, body(otherId));
    const filtered = await w.call("GET", `/v1/work-items?projectId=${otherId}`, admin);
    expect(itemsOf<unknown>(filtered.body).map((x) => at(x, "projectId"))).toEqual([otherId]);

    expect((await w.call("POST", "/v1/work-items", admin, body(randomUUID()))).status).toBe(404);
    await w.call("POST", `/v1/projects/${otherId}/archive`, admin);
    expect((await w.call("POST", "/v1/work-items", admin, body(otherId))).status).toBe(409);
  });

  it("never shows, reads or adds to another tenant's work (decoy)", async () => {
    const mine = await tenant("mine");
    const theirs = await tenant("theirs");
    const secret = await w.call("POST", "/v1/work-items", { workspaceId: theirs.ws }, body(theirs.projectId));
    const secretId = String(at(secret.body, "id"));
    const me = { workspaceId: mine.ws };

    expect(itemsOf((await w.call("GET", "/v1/work-items", me)).body)).toEqual([]);
    expect(itemsOf((await w.call("GET", `/v1/work-items?projectId=${theirs.projectId}`, me)).body)).toEqual(
      [],
    );
    expect((await w.call("GET", `/v1/work-items/${secretId}`, me)).status).toBe(404);
    // Creating in their project from my tenant is a 404, and records nothing anywhere.
    expect((await w.call("POST", "/v1/work-items", me, body(theirs.projectId))).status).toBe(404);
    const count = await w.sql<{ n: bigint }[]>`SELECT count(*) AS n FROM work_items
      WHERE project_id = ${theirs.projectId}::uuid`;
    expect(count[0]?.n).toBe(1n);
  });
});
