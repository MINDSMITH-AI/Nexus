import { readFileSync, statSync } from "node:fs";
import { z } from "zod";

const Env = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    API_HOST: z.string().min(1).default("127.0.0.1"),
    API_PORT: z.coerce.number().int().min(1).max(65535).default(8787),
    DATABASE_URL: z.string().min(1).optional(),
    GITHUB_APP_ID: z.string().min(1).optional(),
    /** Path to the App private key, mode 0600. */
    GITHUB_APP_PRIVATE_KEY_FILE: z.string().min(1).optional(),
    /** Path to the webhook secret, mode 0600. */
    GITHUB_WEBHOOK_SECRET_FILE: z.string().min(1).optional(),
    /** `fake`: development only, jobs "run" without a sandbox or model. Unset: jobs stay queued. */
    NEXUS_RUNNER: z.enum(["fake"]).optional(),
  })
  .refine((e) => !(e.NEXUS_RUNNER && e.NODE_ENV === "production"), {
    path: ["NEXUS_RUNNER"],
    error: "the fake runner cannot be used in production",
  });
export type Env = z.infer<typeof Env>;

/** Validated once at boot; an invalid environment stops the process with every problem listed. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = Env.safeParse(source);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid configuration: ${problems}`);
  }
  return parsed.data;
}

/** A secret lives in a file only its owner can read (AGENTS.md 5.7). The error never includes the content. */
export function readSecretFile(path: string): string {
  if ((statSync(path).mode & 0o077) !== 0)
    throw new Error(`Invalid configuration: ${path} must be readable by its owner only (chmod 600)`);
  return readFileSync(path, "utf8").trim();
}

/** `null` when no GitHub App is configured; half a configuration stops the process. */
export function loadGitHubApp(source: NodeJS.ProcessEnv = process.env) {
  const { GITHUB_APP_ID: appId, GITHUB_APP_PRIVATE_KEY_FILE: keyFile } = loadEnv(source);
  if (!appId && !keyFile) return null;
  if (!appId || !keyFile)
    throw new Error("Invalid configuration: set both GITHUB_APP_ID and GITHUB_APP_PRIVATE_KEY_FILE");
  return { appId, privateKey: readSecretFile(keyFile) };
}

export function loadWebhookSecret(source: NodeJS.ProcessEnv = process.env): string | null {
  const file = loadEnv(source).GITHUB_WEBHOOK_SECRET_FILE;
  if (!file) return null;
  const secret = readSecretFile(file);
  if (!secret) throw new Error(`Invalid configuration: ${file} is empty`);
  return secret;
}
