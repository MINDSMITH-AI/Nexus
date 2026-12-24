import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { RegisterOrganizationUseCase } from "../src/contexts/identity/application/register-organization.use-case.js";
import { World } from "./helpers/world.js";

const PASSWORD = "fixture-password-not-a-secret";

describe("RegisterOrganizationUseCase", () => {
  let w: World;
  beforeAll(async () => {
    w = await World.boot();
  });
  afterAll(() => w.close());

  const input = (over: Partial<Parameters<RegisterOrganizationUseCase["execute"]>[0]> = {}) => {
    const id = randomUUID().slice(0, 8);
    return {
      organizationName: "Acme",
      slug: `acme-${id}`,
      timezone: "UTC",
      ownerEmail: `Owner-${id}@Example.test`,
      ownerDisplayName: "Owner",
      ownerPassword: PASSWORD,
      correlationId: randomUUID(),
      ...over,
    };
  };

  const signIn = (email: string) =>
    w.app.inject({ method: "POST", url: "/v1/auth/sign-in", payload: { email, password: PASSWORD } });

  it("creates a tenant whose owner can sign in as admin of that workspace", async () => {
    const data = input();
    const { workspaceId, userId } = await w.get(RegisterOrganizationUseCase).execute(data);
    const res = await signIn(data.ownerEmail);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ user: { id: userId }, workspaceId });
  });

  it("rejects a short password before touching the database", async () => {
    const data = input({ ownerPassword: "short" });
    await expect(w.get(RegisterOrganizationUseCase).execute(data)).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
    });
    expect(await w.prisma.client.workspace.count({ where: { slug: data.slug } })).toBe(0);
  });

  it("rolls the workspace back when the owner's email is already taken", async () => {
    const first = input();
    await w.get(RegisterOrganizationUseCase).execute(first);
    const second = input({ ownerEmail: first.ownerEmail });
    await expect(w.get(RegisterOrganizationUseCase).execute(second)).rejects.toMatchObject({
      code: "CONFLICT",
    });
    expect(await w.prisma.client.workspace.count({ where: { slug: second.slug } })).toBe(0);
  });
});
