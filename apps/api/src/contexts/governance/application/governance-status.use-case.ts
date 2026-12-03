import { Inject, Injectable } from "@nestjs/common";
import { CLOCK, type Clock } from "../../../shared/domain/clock.js";
import { authorize, type CallContext } from "../../../shared/domain/principal.js";
import { budgetState, type BudgetState } from "../domain/budget.js";
import type { GovernanceControls } from "../domain/controls.js";
import { dayWindow } from "../domain/day-window.js";
import {
  CONTROLS_REPOSITORY,
  SPEND_REPOSITORY,
  WORKSPACE_TIMEZONES,
  type ControlsRepository,
  type SpendRepository,
  type WorkspaceTimezones,
} from "../domain/ports.js";

export type GovernanceStatusView = {
  readonly controls: GovernanceControls;
  readonly budget: BudgetState;
  readonly timezone: string;
  readonly resetsAt: Date;
};

@Injectable()
export class GetGovernanceStatusUseCase {
  constructor(
    @Inject(CONTROLS_REPOSITORY) private readonly controls: ControlsRepository,
    @Inject(SPEND_REPOSITORY) private readonly spend: SpendRepository,
    @Inject(WORKSPACE_TIMEZONES) private readonly zones: WorkspaceTimezones,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async execute(ctx: CallContext): Promise<GovernanceStatusView> {
    authorize(ctx.principal, "governance.read");
    return this.forWorkspace(ctx.principal.workspaceId);
  }

  /** The same view without a caller: for code inside the trust boundary (other contexts, the sweep). */
  async forWorkspace(workspaceId: string): Promise<GovernanceStatusView> {
    const timezone = await this.zones.timezoneOf(workspaceId);
    const window = dayWindow(this.clock.now(), timezone);
    const [controls, spent] = await Promise.all([
      this.controls.read(workspaceId),
      this.spend.sumCounted(workspaceId, window.start, window.end),
    ]);
    return {
      controls,
      budget: budgetState(controls.dailyBudgetMicros, spent),
      timezone,
      resetsAt: window.end,
    };
  }
}
