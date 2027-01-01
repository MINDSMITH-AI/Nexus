import { randomUUID } from "node:crypto";
import { Test } from "@nestjs/testing";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { AppModule } from "../../src/app.module.js";
import { CreateWorkspaceUseCase } from "../../src/contexts/workspaces/application/create-workspace.use-case.js";
import { ErrorFilter } from "../../src/shared/http/error.filter.js";
import { PrismaService } from "../../src/shared/infrastructure/prisma/prisma.service.js";
import type { Role } from "../../src/shared/domain/principal.js";

export type Caller = { workspaceId: string; user?: string; roles?: Role[] };

/** A booted app over the real database, plus helpers to create tenants and call the API as someone. */
export class World {
  private constructor(
    readonly app: NestFastifyApplication,
    readonly prisma: PrismaService,
  ) {}

  /** `overrides` replaces ports to the outside world (token and fake). */
  static async boot(overrides: [symbol, unknown][] = []): Promise<World> {
    let builder = Test.createTestingModule({ imports: [AppModule] });
    for (const [token, value] of overrides) builder = builder.overrideProvider(token).useValue(value);
    const mod = await builder.compile();
    const options = { rawBody: true };
    // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- Nest types its options bag as a class
    const app = mod.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), options);
    app.useGlobalFilters(new ErrorFilter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    return new World(app, app.get(PrismaService));
  }

  close(): Promise<void> {
    return this.app.close();
  }

  get<T>(token: abstract new (...args: never[]) => T): T {
    return this.app.get(token);
  }

  /** A fresh tenant with a unique slug. */
  async workspace(timezone = "UTC"): Promise<string> {
    const slug = `ws-${randomUUID().slice(0, 8)}`;
    const w = await this.get(CreateWorkspaceUseCase).execute({
      slug,
      name: slug,
      timezone,
      actor: "test",
      correlationId: randomUUID(),
    });
    return w.id;
  }

  async call(method: "GET" | "POST" | "PUT", url: string, as?: Caller, body?: unknown) {
    const headers: Record<string, string> = {};
    if (as) {
      headers["x-dev-user"] = as.user ?? "tester";
      headers["x-dev-workspace"] = as.workspaceId;
      headers["x-dev-roles"] = (as.roles ?? ["admin"]).join(",");
    }
    const res = await this.app.inject({
      method,
      url,
      headers,
      ...(body === undefined ? {} : { payload: body as object }),
    });
    return { status: res.statusCode, body: res.json<unknown>() };
  }

  sql<T>(strings: TemplateStringsArray, ...values: unknown[]): Promise<T> {
    return this.prisma.client.$queryRaw<T>(strings, ...values);
  }
}

/** Reads `path` ("a.b") from a JSON body. */
export function at(body: unknown, path: string): unknown {
  return path
    .split(".")
    .reduce<unknown>(
      (o, k) => (o !== null && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined),
      body,
    );
}

export const itemsOf = <T>(body: unknown): T[] => at(body, "items") as T[];
