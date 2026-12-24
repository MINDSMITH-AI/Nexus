import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  PrismaOrganizationRepository,
  PrismaSessionRepository,
  PrismaUserRepository,
} from "../src/contexts/identity/infrastructure/prisma-identity.repositories.js";
import { addMember, createOrganization, removeMember } from "../src/contexts/identity/domain/organization.js";
import {
  generateSessionToken,
  hashSessionToken,
  newSession,
  revoke,
} from "../src/contexts/identity/domain/session.js";
import { World } from "./helpers/world.js";

describe("identity repositories", () => {
  let w: World;
  let users: PrismaUserRepository;
  let orgs: PrismaOrganizationRepository;
  let sessions: PrismaSessionRepository;
  beforeAll(async () => {
    w = await World.boot();
    users = new PrismaUserRepository(w.prisma);
    orgs = new PrismaOrganizationRepository(w.prisma);
    sessions = new PrismaSessionRepository(w.prisma);
  });
  afterAll(() => w.close());

  const user = () =>
    users.create({ email: `${randomUUID()}@example.test`, displayName: "Test", passwordHash: "fake-hash" });
  const now = new Date("2026-01-01T00:00:00Z");

  it("maps users to domain entities and rejects a duplicate email", async () => {
    const u = await user();
    expect(await users.findById(u.id)).toEqual(u);
    expect(await users.findByEmail(u.email)).toEqual(u);
    expect(await users.findByEmail("nobody@example.test")).toBeNull();
    await expect(
      users.create({ email: u.email, displayName: "Dup", passwordHash: "x" }),
    ).rejects.toMatchObject({ kind: "conflict" });
  });

  it("round-trips an organization aggregate, including member changes and removal", async () => {
    const ws = await w.workspace();
    const [a, b] = [await user(), await user()];
    let org = createOrganization(ws, "Acme", a.id, now);
    await orgs.save(org);
    org = addMember(org, b.id, "viewer", now);
    await orgs.save(org);
    expect(await orgs.findById(ws)).toEqual(org);

    org = removeMember(org, b.id);
    await orgs.save(org);
    expect((await orgs.findById(ws))?.memberships.map((m) => m.userId)).toEqual([a.id]);
    expect(await orgs.findById(randomUUID())).toBeNull();
  });

  it("lists only the organizations a user belongs to (decoy tenant)", async () => {
    const [wsA, wsB] = [await w.workspace(), await w.workspace()];
    const [a, b] = [await user(), await user()];
    await orgs.save(createOrganization(wsA, "A", a.id, now));
    await orgs.save(createOrganization(wsB, "B", b.id, now));
    expect((await orgs.listForUser(a.id)).map((o) => o.id)).toEqual([wsA]);
    expect((await orgs.listForUser(b.id)).map((o) => o.id)).toEqual([wsB]);
  });

  it("stores only the token hash, finds by hash, and persists revocation", async () => {
    const ws = await w.workspace();
    const u = await user();
    await orgs.save(createOrganization(ws, "A", u.id, now));
    const token = generateSessionToken();
    const created = await sessions.create(
      newSession({ userId: u.id, organizationId: ws, tokenHash: hashSessionToken(token) }, 60_000, now),
    );

    const rows = await w.sql<
      { token_hash: string }[]
    >`SELECT token_hash FROM sessions WHERE id = ${created.id}::uuid`;
    expect(rows[0]?.token_hash).toBe(hashSessionToken(token));
    expect(rows[0]?.token_hash).not.toContain(token);

    expect(await sessions.findByTokenHash(hashSessionToken(token))).toEqual(created);
    expect(await sessions.findByTokenHash(token)).toBeNull(); // the raw token is not a key
    await sessions.save(revoke(created, now));
    expect((await sessions.findByTokenHash(hashSessionToken(token)))?.revokedAt).toEqual(now);
  });

  it("the database refuses a raw token, an unknown role and a session in a missing organization", async () => {
    const ws = await w.workspace();
    const u = await user();
    await orgs.save(createOrganization(ws, "A", u.id, now));
    await expect(
      sessions.create(newSession({ userId: u.id, organizationId: ws, tokenHash: "not-a-hash" }, 60_000, now)),
    ).rejects.toThrow();
    await expect(
      sessions.create(
        newSession({ userId: u.id, organizationId: randomUUID(), tokenHash: hashSessionToken("x") }, 1, now),
      ),
    ).rejects.toThrow();
    await expect(
      w.sql`INSERT INTO memberships (workspace_id, user_id, role) VALUES (${ws}::uuid, ${u.id}::uuid, 'root')`,
    ).rejects.toThrow();
  });
});
