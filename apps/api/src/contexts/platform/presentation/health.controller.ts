import { Controller, Get, Inject } from "@nestjs/common";
import type { HealthResponse } from "@nexus/contracts";
import { GetHealthUseCase } from "../application/get-health.use-case.js";

@Controller("v1/health")
export class HealthController {
  constructor(@Inject(GetHealthUseCase) private readonly getHealth: GetHealthUseCase) {}

  @Get()
  async get(): Promise<HealthResponse> {
    const report = await this.getHealth.execute();
    return {
      status: report.status,
      checks: report.checks.map((c) => ({ name: c.name, status: c.up ? "up" : "down" })),
    };
  }
}
