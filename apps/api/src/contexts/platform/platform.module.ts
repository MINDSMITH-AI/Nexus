import { Module } from "@nestjs/common";
import { GetHealthUseCase } from "./application/get-health.use-case.js";
import { HEALTH_PROBES } from "./domain/health-report.js";
import { ProcessProbe } from "./infrastructure/process-probe.js";
import { HealthController } from "./presentation/health.controller.js";

@Module({
  controllers: [HealthController],
  providers: [GetHealthUseCase, { provide: HEALTH_PROBES, useValue: [new ProcessProbe()] }],
})
export class PlatformModule {}
