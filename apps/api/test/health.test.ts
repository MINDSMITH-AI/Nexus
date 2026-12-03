import { Test } from "@nestjs/testing";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { HealthResponse } from "@nexus/contracts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../src/app.module.js";
import { summarize } from "../src/contexts/platform/domain/health-report.js";

describe("health", () => {
  let app: NestFastifyApplication;
  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });
  afterAll(() => app.close());

  it("GET /v1/health answers the contract", async () => {
    const res = await app.inject({ method: "GET", url: "/v1/health" });
    expect(res.statusCode).toBe(200);
    expect(HealthResponse.parse(res.json()).status).toBe("ok");
  });

  it("any probe down degrades the report (domain rule)", () => {
    expect(
      summarize([
        { name: "a", up: true },
        { name: "b", up: false },
      ]).status,
    ).toBe("degraded");
  });
});
