import { randomUUID } from "node:crypto";
import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { AppModule } from "./app.module.js";
import { RunNextJobUseCase } from "./contexts/execution/application/run-next-job.use-case.js";
import { RUNNER, type Runner } from "./contexts/execution/domain/runner.js";
import { loadEnv } from "./shared/config/env.js";
import { ErrorFilter } from "./shared/http/error.filter.js";

async function bootstrap(): Promise<void> {
  const env = loadEnv();
  // Webhook signatures are computed over the exact bytes received.
  const options = { rawBody: true };
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({ genReqId: () => randomUUID(), requestIdHeader: false, bodyLimit: 1024 * 1024 }),
    // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- Nest types its options bag as a class
    options,
  );
  app.useGlobalFilters(new ErrorFilter());
  app.enableShutdownHooks();
  await app.listen(env.API_PORT, env.API_HOST);

  // shortcut: the API process drains the queue; move this to apps/worker with the first real runner.
  const runner = app.get<Runner | null>(RUNNER);
  if (runner) {
    const runNext = app.get(RunNextJobUseCase);
    let busy = false;
    setInterval(() => {
      if (busy) return;
      busy = true;
      runNext
        .execute(runner)
        .catch((error: unknown) => {
          new Logger("runner").error(error);
        })
        .finally(() => {
          busy = false;
        });
    }, 1000).unref();
  }
}

void bootstrap();
