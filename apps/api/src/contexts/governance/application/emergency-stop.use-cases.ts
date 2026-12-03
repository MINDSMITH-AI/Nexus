import { Inject, Injectable } from "@nestjs/common";
import { EVENT_BUS, type EventBus } from "../../../shared/application/event-bus.js";
import {
  TRANSACTION_RUNNER,
  type TransactionRunner,
} from "../../../shared/application/transaction-runner.js";
import { CLOCK, type Clock } from "../../../shared/domain/clock.js";
import { actorOf, authorize, type CallContext } from "../../../shared/domain/principal.js";
import { assertNotStopped, setDailyBudget, setEmergencyStop } from "../domain/controls.js";
import { AUDIT_LOG, CONTROLS_REPOSITORY, type AuditLog, type ControlsRepository } from "../domain/ports.js";
import { toUsd } from "../domain/money.js";
import { GetGovernanceStatusUseCase, type GovernanceStatusView } from "./governance-status.use-case.js";

/** Published after the stop changed; the execution context cancels queued work and asks running work to stop. */
export type EmergencyStopChanged = {
  readonly type: "governance.emergency_stop_changed";
  readonly workspaceId: string;
  readonly engaged: boolean;
  readonly at: Date;
  readonly correlationId: string;
};

@Injectable()
export class SetEmergencyStopUseCase {
  constructor(
    @Inject(CONTROLS_REPOSITORY) private readonly controls: ControlsRepository,
    @Inject(AUDIT_LOG) private readonly audit: AuditLog,
    @Inject(TRANSACTION_RUNNER) private readonly tx: TransactionRunner,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(EVENT_BUS) private readonly events: EventBus,
    @Inject(GetGovernanceStatusUseCase) private readonly status: GetGovernanceStatusUseCase,
  ) {}

  async execute(ctx: CallContext, engaged: boolean): Promise<GovernanceStatusView> {
    authorize(ctx.principal, "governance.control");
    const { workspaceId } = ctx.principal;
    const now = this.clock.now();
    const changed = await this.tx.run(async () => {
      const current = await this.controls.lockForUpdate(workspaceId);
      const next = setEmergencyStop(current, engaged, now);
      if (!next.changed) return false;
      await this.controls.save(next.value);
      await this.audit.record({
        workspaceId,
        actor: actorOf(ctx.principal),
        action: engaged ? "governance.emergency_stop.engage" : "governance.emergency_stop.release",
        resourceType: "governance",
        resourceId: workspaceId,
        correlationId: ctx.correlationId,
      });
      return true;
    });
    // After commit: subscribers see the committed state.
    if (changed) {
      const event: EmergencyStopChanged = {
        type: "governance.emergency_stop_changed",
        workspaceId,
        engaged,
        at: now,
        correlationId: ctx.correlationId,
      };
      await this.events.publish(event);
    }
    return this.status.forWorkspace(workspaceId);
  }
}

@Injectable()
export class SetDailyBudgetUseCase {
  constructor(
    @Inject(CONTROLS_REPOSITORY) private readonly controls: ControlsRepository,
    @Inject(AUDIT_LOG) private readonly audit: AuditLog,
    @Inject(TRANSACTION_RUNNER) private readonly tx: TransactionRunner,
    @Inject(GetGovernanceStatusUseCase) private readonly status: GetGovernanceStatusUseCase,
  ) {}

  async execute(ctx: CallContext, dailyCapUsd: number): Promise<GovernanceStatusView> {
    authorize(ctx.principal, "governance.control");
    const { workspaceId } = ctx.principal;
    await this.tx.run(async () => {
      const current = await this.controls.lockForUpdate(workspaceId);
      const next = setDailyBudget(current, dailyCapUsd);
      if (!next.changed) return;
      await this.controls.save(next.value);
      await this.audit.record({
        workspaceId,
        actor: actorOf(ctx.principal),
        action: "governance.budget.set",
        resourceType: "governance",
        resourceId: workspaceId,
        correlationId: ctx.correlationId,
        metadata: { fromUsd: toUsd(current.dailyBudgetMicros), toUsd: toUsd(next.value.dailyBudgetMicros) },
      });
    });
    return this.status.forWorkspace(workspaceId);
  }
}

/** Public gate for other contexts: refuses (409 EMERGENCY_STOP) while the stop is engaged. */
@Injectable()
export class AssertNotStoppedUseCase {
  constructor(@Inject(CONTROLS_REPOSITORY) private readonly controls: ControlsRepository) {}

  /** Share-locks the controls row, so call it inside the transaction that starts the work. */
  async execute(workspaceId: string): Promise<void> {
    assertNotStopped(await this.controls.lockShared(workspaceId));
  }
}
