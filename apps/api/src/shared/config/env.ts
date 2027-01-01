import { z } from "zod";

const Env = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    API_HOST: z.string().min(1).default("127.0.0.1"),
    API_PORT: z.coerce.number().int().min(1).max(65535).default(8787),
    DATABASE_URL: z.string().min(1).optional(),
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
