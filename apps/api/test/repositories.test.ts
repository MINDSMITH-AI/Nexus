import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { LinkInstallationUseCase } from "../src/contexts/integrations/application/link-installation.use-case.js";
import { GITHUB_CLIENT, type GitHubClient } from "../src/contexts/integrations/domain/ports.js";
import { at, itemsOf, World } from "./helpers/world.js";

const repo = (id: number, fullName: string) => ({ id, fullName, private: true, defaultBranch: "main" });
const installations: Record<number, { login: string; repos: ReturnType<typeof repo>[] }> = {
  11: { login: "acme", repos: [repo(1, "acme/web"), repo(2, "acme/api")] },
  22: { login: "globex", repos: [repo(3, "globex/secret")] },
};
const github: GitHubClient = {
  accountOf: (id) => Promise.resolve(installations[id]?.login ?? "nobody"),
  listRepositories: (id) => Promise.resolve(installations[id]?.repos ?? []),
};

describe("repositories", () => {
  let w: World;
  beforeAll(async () => {
    w = await World.boot([[GITHUB_CLIENT, github]]);
  });
  afterAll(async () => {
    await w.sql`DELETE FROM project_repositories`;
    await w.sql`DELETE FROM github_installations`;
    await w.close();
  });

  const link = (workspaceId: string, installationId: number) =>
    w.get(LinkInstallationUseCase).execute({
      workspaceId,
      installationId,
      actor: "operator",
      correlationId: randomUUID(),
    });
  async function tenant() {
    const ws = await w.workspace();
    const admin = { workspaceId: ws };
    const p = await w.call("POST", "/v1/projects", admin, { slug: "shop", name: "Shop" });
    return { ws, admin, projectId: String(at(p.body, "id")) };
  }
  const bind = (
    as: { workspaceId: string; roles?: ["developer"] },
    projectId: string,
    repositoryId: number,
  ) => w.call("PUT", `/v1/projects/${projectId}/repository`, as, { repositoryId });

  it("shows nothing until an installation is linked, then its repositories, and binds one", async () => {
    const { ws, admin, projectId } = await tenant();
    expect((await w.call("GET", "/v1/repositories", admin)).body).toEqual({ account: null, items: [] });
    await link(ws, 11);
    await link(ws, 11); // running the command twice changes nothing
    expect((await bind(admin, projectId, 2)).status).toBe(200);
    const res = await w.call("GET", "/v1/repositories", admin);
    expect(at(res.body, "account")).toBe("acme");
    expect(itemsOf(res.body)).toEqual([
      { ...repo(1, "acme/web"), projectId: null },
      { ...repo(2, "acme/api"), projectId },
    ]);
    const audit = await w.sql<{ action: string }[]>`SELECT action FROM audit_records
      WHERE workspace_id = ${ws}::uuid AND action LIKE 'github.%' ORDER BY occurred_at`;
    expect(audit.map((a) => a.action)).toEqual(["github.installation.link", "github.repository.bind"]);
  });

  it("keeps tenants apart (decoy): no claiming, seeing or binding another's repositories", async () => {
    const mine = await tenant();
    const theirs = await tenant();
    await link(theirs.ws, 22);
    await expect(link(mine.ws, 22)).rejects.toThrow(/already linked/);
    expect(at((await w.call("GET", "/v1/repositories", mine.admin)).body, "account")).toBeNull();
    expect((await bind(mine.admin, mine.projectId, 3)).status).toBe(404);
    expect((await bind(mine.admin, theirs.projectId, 3)).status).toBe(404);
  });

  it("is for admins only, and refuses a repository outside the installation", async () => {
    const { admin, projectId } = await tenant();
    const developer = { ...admin, roles: ["developer"] as ["developer"] };
    expect((await w.call("GET", "/v1/repositories", developer)).status).toBe(403);
    expect((await bind(developer, projectId, 1)).status).toBe(403);
    expect((await bind(admin, projectId, 999)).status).toBe(404);
  });
});
