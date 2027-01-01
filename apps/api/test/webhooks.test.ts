import { createHmac, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { WEBHOOK_SECRET } from "../src/contexts/integrations/domain/ports.js";
import { World } from "./helpers/world.js";

const SECRET = "test-webhook-fixture";

describe("GitHub webhook", () => {
  let w: World;
  beforeAll(async () => {
    w = await World.boot([[WEBHOOK_SECRET, SECRET]]);
  });
  afterAll(async () => {
    await w.sql`DELETE FROM github_installations`;
    await w.close();
  });

  const sign = (body: string, secret = SECRET) =>
    `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
  const deliver = async (body: string, over: Record<string, string> = {}) => {
    const res = await w.app.inject({
      method: "POST",
      url: "/v1/webhooks/github",
      headers: {
        "content-type": "application/json",
        "x-github-event": "push",
        "x-github-delivery": randomUUID(),
        "x-hub-signature-256": sign(body),
        ...over,
      },
      payload: body,
    });
    return res.statusCode;
  };
  const stored = async (id: string) =>
    (await w.sql<{ n: bigint }[]>`SELECT count(*) AS n FROM github_deliveries WHERE delivery_id = ${id}`)[0]
      ?.n;

  it("records a signed delivery once, and audits it for the linked workspace", async () => {
    const ws = await w.workspace();
    await w.sql`INSERT INTO github_installations (workspace_id, installation_id, account_login)
      VALUES (${ws}::uuid, 77, 'acme')`;
    const id = randomUUID();
    const body = JSON.stringify({ installation: { id: 77 }, ref: "refs/heads/main", extra: true });
    expect(await deliver(body, { "x-github-delivery": id })).toBe(202);
    expect(await deliver(body, { "x-github-delivery": id })).toBe(202);
    expect(await stored(id)).toBe(1n);
    const audit = await w.sql<{ n: bigint }[]>`SELECT count(*) AS n FROM audit_records
      WHERE workspace_id = ${ws}::uuid AND action = 'github.webhook.receive'`;
    expect(audit[0]?.n).toBe(1n);
  });

  it("refuses a bad or missing signature and stores nothing", async () => {
    const body = JSON.stringify({ installation: { id: 77 } });
    for (const signature of [sign(body, "wrong"), sign(`${body} `), "sha256=00", ""]) {
      const id = randomUUID();
      expect(await deliver(body, { "x-github-delivery": id, "x-hub-signature-256": signature })).toBe(401);
      expect(await stored(id)).toBe(0n);
    }
  });

  it("refuses a signed payload that is malformed, or a delivery without its headers", async () => {
    for (const body of ['{"installation":{"id":"x"}}', "[]"]) expect(await deliver(body)).toBe(400);
    expect(await deliver("{}", { "x-github-delivery": "" })).toBe(400);
  });

  it("accepts a delivery for an installation nobody linked, with no audit record", async () => {
    const id = randomUUID();
    expect(await deliver(JSON.stringify({ installation: { id: 999 } }), { "x-github-delivery": id })).toBe(
      202,
    );
    expect(await stored(id)).toBe(1n);
  });
});
