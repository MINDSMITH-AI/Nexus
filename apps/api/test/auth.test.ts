import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PASSWORD_HASHER } from "../src/contexts/identity/application/ports.js";
import { addMember, createOrganization, removeMember } from "../src/contexts/identity/domain/organization.js";
import {
  ORGANIZATION_REPOSITORY,
  USER_REPOSITORY,
  type OrganizationRepository,
  type UserRepository,
} from "../src/contexts/identity/domain/ports.js";
import { hashSessionToken } from "../src/contexts/identity/domain/session.js";
import type { MemberRole } from "../src/contexts/identity/domain/organization.js";
import { at, World } from "./helpers/world.js";

const PASSWORD = "correct horse battery staple"; // obviously fake test value

describe("sign-in, sessions and the session principal resolver", () => {
  let w: World;
  beforeAll(async () => {
    w = await World.boot();
  });
  afterAll(() => w.close());

  /** A tenant with one member of the given role. */
  async function member(role: MemberRole = "owner", workspaceId?: string) {
    const users = w.app.get<UserRepository>(USER_REPOSITORY);
    const orgs = w.app.get<OrganizationRepository>(ORGANIZATION_REPOSITORY);
    const hasher = w.app.get<{ hash(p: string): Promise<string> }>(PASSWORD_HASHER);
    if (!workspaceId && role !== "owner") return member(role, (await member("owner")).ws);
    const ws = workspaceId ?? (await w.workspace());
    const user = await users.create({
      email: `${randomUUID()}@example.test`,
      displayName: "Test",
      passwordHash: await hasher.hash(PASSWORD),
    });
    const now = new Date();
    const existing = await orgs.findById(ws);
    await orgs.save(
      existing ? addMember(existing, user.id, role, now) : createOrganization(ws, "Org", user.id, now),
    );
    return { ws, user };
  }

  const signIn = (email: string, password = PASSWORD, organizationId?: string) =>
    w.app.inject({
      method: "POST",
      url: "/v1/auth/sign-in",
      payload: { email, password, ...(organizationId ? { organizationId } : {}) },
    });
  const cookieOf = (res: { headers: Record<string, unknown> }): string =>
    String(res.headers["set-cookie"]).split(";")[0] ?? "";
  const as = (cookie: string, method: "GET" | "POST", url: string, payload?: object) =>
    w.app.inject({ method, url, headers: { cookie }, ...(payload ? { payload } : {}) });

  it("signs in with an httpOnly cookie, stores only the token hash, and authenticates later calls", async () => {
    const { ws, user } = await member();
    const res = await signIn(user.email);
    expect(res.statusCode).toBe(200);
    const setCookie = String(res.headers["set-cookie"]);
    expect(setCookie).toMatch(/^nexus_session=[\w-]{43}; HttpOnly; SameSite=Lax; Path=\//);
    expect(res.json()).toMatchObject({ user: { id: user.id }, workspaceId: ws, roles: ["admin"] });
    expect(JSON.stringify(res.json())).not.toContain("passwordHash");

    const cookie = cookieOf(res);
    const token = cookie.split("=")[1] ?? "";
    const rows = await w.sql<
      { token_hash: string }[]
    >`SELECT token_hash FROM sessions WHERE user_id = ${user.id}::uuid`;
    expect(rows.map((r) => r.token_hash)).toEqual([hashSessionToken(token)]);

    expect(at((await as(cookie, "GET", "/v1/auth/me")).json(), "user.email")).toBe(user.email);
    // A protected route in another context accepts the session with no dev headers.
    const created = await as(cookie, "POST", "/v1/projects", { slug: "shop", name: "Shop" });
    expect(created.statusCode).toBe(201);
    expect(at(created.json(), "workspaceId")).toBe(ws);
  });

  it("answers a wrong password and an unknown email identically with INVALID_CREDENTIALS", async () => {
    const { user } = await member();
    const wrong = await signIn(user.email, "nope");
    const unknown = await signIn(`${randomUUID()}@example.test`, "nope");
    expect(wrong.statusCode).toBe(401);
    expect(unknown.statusCode).toBe(401);
    expect(at(wrong.json(), "error.code")).toBe("INVALID_CREDENTIALS");
    expect(at(wrong.json(), "error.message")).toBe(at(unknown.json(), "error.message"));
    expect(wrong.headers["set-cookie"]).toBeUndefined();
  });

  it("locks an email after 5 failures (429, even with the right password) without affecting others", async () => {
    const { user } = await member();
    const other = await member();
    for (let i = 0; i < 5; i++) expect((await signIn(user.email, "nope")).statusCode).toBe(401);
    const locked = await signIn(user.email);
    expect(locked.statusCode).toBe(429);
    expect(at(locked.json(), "error.code")).toBe("RATE_LIMITED");
    expect(at(locked.json(), "error.details.retryAfterSeconds")).toBeGreaterThan(0);
    expect((await signIn(other.user.email)).statusCode).toBe(200);
  });

  it("rejects an expired session with SESSION_EXPIRED and the guard treats it as signed out", async () => {
    const { user } = await member();
    const cookie = cookieOf(await signIn(user.email));
    await w.sql`UPDATE sessions SET created_at = now() - interval '2 days', expires_at = now() - interval '1 day' WHERE user_id = ${user.id}::uuid`;
    const me = await as(cookie, "GET", "/v1/auth/me");
    expect(me.statusCode).toBe(401);
    expect(at(me.json(), "error.code")).toBe("SESSION_EXPIRED");
    expect((await as(cookie, "GET", "/v1/projects")).statusCode).toBe(401);
  });

  it("signs out: the session is revoked, the cookie cleared, and signing out twice is fine", async () => {
    const { user } = await member();
    const cookie = cookieOf(await signIn(user.email));
    const out = await as(cookie, "POST", "/v1/auth/sign-out");
    expect(out.statusCode).toBe(204);
    expect(String(out.headers["set-cookie"])).toContain("Max-Age=0");
    expect((await as(cookie, "GET", "/v1/auth/me")).statusCode).toBe(401);
    expect((await as(cookie, "POST", "/v1/auth/sign-out")).statusCode).toBe(204);
    expect((await w.app.inject({ method: "POST", url: "/v1/auth/sign-out" })).statusCode).toBe(204);
  });

  it("rejects missing, garbage and malformed credentials and bodies", async () => {
    expect((await w.app.inject({ method: "GET", url: "/v1/auth/me" })).statusCode).toBe(401);
    expect((await as("nexus_session=garbage", "GET", "/v1/auth/me")).statusCode).toBe(401);
    expect((await as("nexus_session=garbage", "GET", "/v1/projects")).statusCode).toBe(401);
    expect(
      (await w.app.inject({ method: "POST", url: "/v1/auth/sign-in", payload: { email: "a@b.c" } }))
        .statusCode,
    ).toBe(400);
  });

  it("maps roles: a viewer session can read projects but not create them", async () => {
    const { user } = await member("viewer");
    const cookie = cookieOf(await signIn(user.email));
    expect((await as(cookie, "GET", "/v1/projects")).statusCode).toBe(200);
    expect((await as(cookie, "POST", "/v1/projects", { slug: "x", name: "x" })).statusCode).toBe(403);
  });

  it("ends access immediately when the membership is removed", async () => {
    const { ws, user } = await member("admin");
    const cookie = cookieOf(await signIn(user.email));
    const orgs = w.app.get<OrganizationRepository>(ORGANIZATION_REPOSITORY);
    const org = await orgs.findById(ws);
    if (!org) throw new Error("organization missing");
    await orgs.save(removeMember(org, user.id));
    expect((await as(cookie, "GET", "/v1/auth/me")).statusCode).toBe(401);
  });

  it("never crosses tenants: a session sees only its own workspace and a foreign organization is refused", async () => {
    const a = await member();
    const b = await member();
    const cookieA = cookieOf(await signIn(a.user.email));
    const cookieB = cookieOf(await signIn(b.user.email));
    const decoy = await as(cookieB, "POST", "/v1/projects", { slug: "decoy", name: "Decoy" });
    const decoyId = String(at(decoy.json(), "id"));

    const list = await as(cookieA, "GET", "/v1/projects");
    expect(at(list.json(), "items")).toEqual([]);
    expect((await as(cookieA, "POST", `/v1/projects/${decoyId}/archive`)).statusCode).toBe(404);
    // Naming another tenant's organization at sign-in is indistinguishable from a wrong password.
    const foreign = await signIn(a.user.email, PASSWORD, b.ws);
    expect(foreign.statusCode).toBe(401);
    expect(at(foreign.json(), "error.code")).toBe("INVALID_CREDENTIALS");
    // A forged tenant header cannot override the session.
    const forged = await w.app.inject({
      method: "GET",
      url: "/v1/projects",
      headers: { cookie: cookieA, "x-dev-user": "x", "x-dev-workspace": b.ws, "x-dev-roles": "admin" },
    });
    expect(at(forged.json(), "items")).toEqual([]);
  });

  it("requires choosing an organization when the user belongs to several", async () => {
    const a = await member();
    const second = await member();
    const orgs = w.app.get<OrganizationRepository>(ORGANIZATION_REPOSITORY);
    const org = await orgs.findById(second.ws);
    if (!org) throw new Error("organization missing");
    await orgs.save(addMember(org, a.user.id, "viewer", new Date()));
    expect((await signIn(a.user.email)).statusCode).toBe(400);
    const chosen = await signIn(a.user.email, PASSWORD, second.ws);
    expect(at(chosen.json(), "workspaceId")).toBe(second.ws);
    expect(at(chosen.json(), "roles")).toEqual(["viewer"]);
  });
});
