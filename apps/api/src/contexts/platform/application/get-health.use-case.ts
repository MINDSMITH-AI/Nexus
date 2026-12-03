import { Inject, Injectable } from "@nestjs/common";
import { HEALTH_PROBES, summarize, type HealthProbe, type HealthReport } from "../domain/health-report.js";

@Injectable()
export class GetHealthUseCase {
  constructor(@Inject(HEALTH_PROBES) private readonly probes: readonly HealthProbe[]) {}

  async execute(): Promise<HealthReport> {
    return summarize(await Promise.all(this.probes.map((p) => p.check())));
  }
}
