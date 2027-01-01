import { createSign } from "node:crypto";
import { z } from "zod";
import type { GitHubClient, Repository } from "../domain/ports.js";

// GitHub sends many more fields than we read, so these strip rather than reject.
const Installation = z.object({ account: z.object({ login: z.string() }) });
const Token = z.object({ token: z.string() });
const Repositories = z.object({
  total_count: z.number(),
  repositories: z.array(
    z.object({
      id: z.number().int(),
      full_name: z.string(),
      private: z.boolean(),
      default_branch: z.string(),
    }),
  ),
});

const b64 = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

/** The GitHub App over REST. Error messages carry the status only: never a token, key or response body. */
export class GitHubAppClient implements GitHubClient {
  constructor(
    private readonly appId: string,
    private readonly privateKey: string,
    private readonly http: typeof fetch = fetch,
  ) {}

  async accountOf(installationId: number): Promise<string> {
    const path = `/app/installations/${installationId}`;
    return (await this.call(path, this.appToken(), Installation)).account.login;
  }

  async listRepositories(installationId: number): Promise<Repository[]> {
    const path = `/app/installations/${installationId}/access_tokens`;
    const { token } = await this.call(path, this.appToken(), Token, "POST");
    const found: Repository[] = [];
    // shortcut: at most 1000 repositories, add search when an installation has more
    for (let page = 1; page <= 10; page++) {
      const body = await this.call(
        `/installation/repositories?per_page=100&page=${page}`,
        token,
        Repositories,
      );
      for (const r of body.repositories)
        found.push({ id: r.id, fullName: r.full_name, private: r.private, defaultBranch: r.default_branch });
      if (found.length >= body.total_count || body.repositories.length === 0) break;
    }
    return found;
  }

  /** A JWT signed by the App's key, valid for nine minutes (GitHub allows ten). */
  private appToken(): string {
    const now = Math.floor(Date.now() / 1000);
    const head = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({ iat: now - 60, exp: now + 540, iss: this.appId })}`;
    return `${head}.${createSign("RSA-SHA256").update(head).sign(this.privateKey, "base64url")}`;
  }

  private async call<S extends z.ZodType>(
    path: string,
    token: string,
    schema: S,
    method = "GET",
  ): Promise<z.infer<S>> {
    const res = await this.http(`https://api.github.com${path}`, {
      method,
      headers: {
        authorization: `Bearer ${token}`,
        accept: "application/vnd.github+json",
        "x-github-api-version": "2022-11-28",
        "user-agent": "nexus",
      },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
    return schema.parse(await res.json());
  }
}
