import { defineConfig, devices } from "@playwright/test";

// Own ports, so a run never collides with (or silently reuses) a developer's servers.
const API_PORT = "8797";
const WEB_PORT = "3210";
const API_URL = `http://127.0.0.1:${API_PORT}`;

/** A throwaway owner in a throwaway database: fixture values, not secrets. */
export const OWNER = {
  email: process.env["E2E_OWNER_EMAIL"] ?? "e2e-owner@example.test",
  password: process.env["E2E_OWNER_PASSWORD"] ?? "e2e-fixture-password-not-a-secret",
};

const DATABASE_URL = process.env["DATABASE_URL"] ?? "postgresql://nexus:nexus@127.0.0.1:5432/nexus";

export default defineConfig({
  testDir: ".",
  forbidOnly: Boolean(process.env["CI"]),
  retries: process.env["CI"] ? 1 : 0,
  reporter: process.env["CI"] ? [["github"], ["list"]] : "list",
  use: { baseURL: `http://localhost:${WEB_PORT}`, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      // Migrate, seed the owner (idempotent), then serve the API.
      command:
        "pnpm --filter @nexus/api db:deploy && pnpm --filter @nexus/api db:seed && pnpm --filter @nexus/api exec tsx src/main.ts",
      cwd: "../..",
      url: `${API_URL}/v1/health`,
      timeout: 120_000,
      reuseExistingServer: false,
      env: {
        DATABASE_URL,
        API_PORT,
        SEED_OWNER_EMAIL: OWNER.email,
        SEED_OWNER_PASSWORD: OWNER.password,
        SEED_ORG_NAME: "E2E Organization",
        SEED_ORG_SLUG: "e2e",
      },
    },
    {
      // The production build: the /api rewrite is fixed at build time, so API_URL is set for both steps.
      command: `pnpm --filter @nexus/web build && pnpm --filter @nexus/web start --port ${WEB_PORT}`,
      cwd: "../..",
      url: `http://localhost:${WEB_PORT}/sign-in`,
      timeout: 240_000,
      reuseExistingServer: false,
      env: { API_URL },
    },
  ],
});
