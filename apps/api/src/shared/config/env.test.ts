import { chmodSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadGitHubApp } from "./env.js";

describe("loadGitHubApp", () => {
  const file = join(mkdtempSync(join(tmpdir(), "nexus-")), "key.pem");
  writeFileSync(file, "not-a-real-key\n");
  const env = { GITHUB_APP_ID: "1", GITHUB_APP_PRIVATE_KEY_FILE: file };

  it("is off when unset and refuses half a configuration", () => {
    expect(loadGitHubApp({})).toBeNull();
    expect(() => loadGitHubApp({ GITHUB_APP_ID: "1" })).toThrow(/set both/);
  });

  it("reads the key only from a file its owner alone can read", () => {
    chmodSync(file, 0o644);
    expect(() => loadGitHubApp(env)).toThrow(/chmod 600/);
    chmodSync(file, 0o600);
    expect(loadGitHubApp(env)).toEqual({ appId: "1", privateKey: "not-a-real-key" });
  });
});
