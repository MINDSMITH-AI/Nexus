import { randomUUID } from "node:crypto";
import { NestFactory } from "@nestjs/core";
import { z } from "zod";
import { AppModule } from "./app.module.js";
import { LinkInstallationUseCase } from "./contexts/integrations/application/link-installation.use-case.js";

const Args = z.object({
  WORKSPACE_ID: z.uuid(),
  GITHUB_INSTALLATION_ID: z.coerce.number().int().positive(),
});

/** `pnpm --filter @nexus/api github:link`: an operator links a GitHub App installation to a workspace. */
async function link(): Promise<void> {
  const args = Args.parse(process.env);
  const app = await NestFactory.createApplicationContext(AppModule);
  try {
    await app.get(LinkInstallationUseCase).execute({
      workspaceId: args.WORKSPACE_ID,
      installationId: args.GITHUB_INSTALLATION_ID,
      actor: "operator",
      correlationId: randomUUID(),
    });
    process.stdout.write("Linked.\n");
  } finally {
    await app.close();
  }
}

void link().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
