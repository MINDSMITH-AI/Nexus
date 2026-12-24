import { randomUUID } from "node:crypto";
import { NestFactory } from "@nestjs/core";
import { z } from "zod";
import { AppModule } from "./app.module.js";
import { RegisterOrganizationUseCase } from "./contexts/identity/application/register-organization.use-case.js";
import { loadEnv } from "./shared/config/env.js";
import { DomainError } from "./shared/domain/errors.js";

const SeedEnv = z.object({
  SEED_OWNER_EMAIL: z.string().min(3),
  SEED_OWNER_PASSWORD: z.string().min(1),
  SEED_ORG_NAME: z.string().min(1).default("Demo Organization"),
  SEED_ORG_SLUG: z.string().min(1).default("demo"),
});

/**
 * `pnpm --filter @nexus/api db:seed`: one organization with its owner, for local work and the E2E run.
 * Credentials come from the environment, never from code. Running it twice changes nothing.
 */
async function seed(): Promise<void> {
  if (loadEnv().NODE_ENV === "production") throw new Error("The seed command does not run in production.");
  const parsed = SeedEnv.safeParse(process.env);
  if (!parsed.success)
    throw new Error(`Seed needs ${parsed.error.issues.map((i) => i.path.join(".")).join(", ")}`);
  const env = parsed.data;
  const app = await NestFactory.createApplicationContext(AppModule);
  try {
    await app.get(RegisterOrganizationUseCase).execute({
      organizationName: env.SEED_ORG_NAME,
      slug: env.SEED_ORG_SLUG,
      timezone: "UTC",
      ownerEmail: env.SEED_OWNER_EMAIL,
      ownerDisplayName: "Owner",
      ownerPassword: env.SEED_OWNER_PASSWORD,
      correlationId: randomUUID(),
    });
    process.stdout.write(`Seeded ${env.SEED_ORG_NAME} with owner ${env.SEED_OWNER_EMAIL}\n`);
  } catch (error) {
    if (!(error instanceof DomainError && error.kind === "conflict")) throw error;
    process.stdout.write("Already seeded; nothing changed.\n");
  } finally {
    await app.close();
  }
}

void seed().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
