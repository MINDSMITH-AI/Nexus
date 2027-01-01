import { generateKeyPairSync, createVerify } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { GitHubAppClient } from "./github-app.client.js";

const { privateKey, publicKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
});
const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }));

describe("GitHubAppClient", () => {
  it("signs an App JWT, exchanges it for an installation token and maps the repositories", async () => {
    const http = vi
      .fn<typeof fetch>()
      .mockImplementationOnce(() => json({ token: "inst-token" }))
      .mockImplementationOnce(() =>
        json({
          total_count: 1,
          repositories: [{ id: 7, full_name: "a/b", private: true, default_branch: "main", extra: 1 }],
        }),
      );
    const client = new GitHubAppClient("123", privateKey, http);
    expect(await client.listRepositories(5)).toEqual([
      { id: 7, fullName: "a/b", private: true, defaultBranch: "main" },
    ]);

    const auth = (n: number) => new Headers(http.mock.calls[n]?.[1]?.headers).get("authorization") ?? "";
    const [head, payload, signature] = auth(0).replace("Bearer ", "").split(".");
    expect(
      createVerify("RSA-SHA256")
        .update(`${head}.${payload}`)
        .verify(publicKey, signature ?? "", "base64url"),
    ).toBe(true);
    expect(JSON.parse(Buffer.from(payload ?? "", "base64url").toString())).toMatchObject({ iss: "123" });
    expect(auth(1)).toBe("Bearer inst-token");
  });

  it("reports the status only when GitHub refuses", async () => {
    const http = vi.fn<typeof fetch>().mockImplementation(() => json({ message: "secret detail" }, 401));
    await expect(new GitHubAppClient("1", privateKey, http).accountOf(5)).rejects.toThrow(
      /^GitHub answered 401$/,
    );
  });
});
