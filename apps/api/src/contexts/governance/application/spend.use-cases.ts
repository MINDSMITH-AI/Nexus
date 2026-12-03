import { Inject, Injectable } from "@nestjs/common";
import {
  TRANSACTION_RUNNER,
  type TransactionRunner,
} from "../../../shared/application/transaction-runner.js";
import { CLOCK, type Clock } from "../../../shared/domain/clock.js";
import { notFound } from "../../../shared/domain/errors.js";
import { assertFits, budgetState } from "../domain/budget.js";
import { assertNotStopped } from "../domain/controls.js";
import { dayWindow } from "../domain/day-window.js";
import { toMicros } from "../domain/money.js";
import {
  CONTROLS_REPOSITORY,
  SPEND_REPOSITORY,
  WORKSPACE_TIMEZONES,
  type ControlsRepository,
  type SpendRepository,
  type WorkspaceTimezones,
} from "../domain/ports.js";
import { newReservation, SPEND_WORK, settle, type SpendSource } from "../domain/spend.js";

export type ReserveSpendInput = {
  readonly workspaceId: string;
  readonly projectId: string;
  readonly source: SpendSource;
  readonly sourceId: string;
  readonly maxUsd: number;
};

/**
 * Reserves the worst case of one model call or agent run against today's budget (public API for other contexts).
 * The controls row is locked for update first, so concurrent reservations queue and can't overshoot the cap
 * together; an engaged emergency stop refuses too. Reserving the same (source, sourceId) again returns the first.
 */
@Injectable()
export class ReserveSpendUseCase {
  constructor(
    @Inject(CONTROLS_REPOSITORY) private readonly controls: ControlsRepository,
    @Inject(SPEND_REPOSITORY) private readonly spend: SpendRepository,
    @Inject(WORKSPACE_TIMEZONES) private readonly zones: WorkspaceTimezones,
    @Inject(TRANSACTION_RUNNER) private readonly tx: TransactionRunner,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  execute(input: ReserveSpendInput): Promise<{ spendId: string }> {
    const reservation = newReservation({
      workspaceId: input.workspaceId,
      projectId: input.projectId,
      source: input.source,
      sourceId: input.sourceId,
      reservedMicros: toMicros(input.maxUsd),
    });
    return this.tx.run(async () => {
      const controls = await this.controls.lockForUpdate(input.workspaceId);
      assertNotStopped(controls);
      const timezone = await this.zones.timezoneOf(input.workspaceId);
      const window = dayWindow(this.clock.now(), timezone);
      const spent = await this.spend.sumCounted(input.workspaceId, window.start, window.end);
      assertFits(
        budgetState(controls.dailyBudgetMicros, spent),
        reservation.reservedMicros,
        SPEND_WORK[input.source],
        timezone,
        window.end,
      );
      const entry = await this.spend.insertIfAbsent(reservation);
      return { spendId: entry.id };
    });
  }
}

/** Replaces a reservation with the measured cost. Settles once: a repeated call changes nothing. */
@Injectable()
export class SettleSpendUseCase {
  constructor(
    @Inject(SPEND_REPOSITORY) private readonly spend: SpendRepository,
    @Inject(TRANSACTION_RUNNER) private readonly tx: TransactionRunner,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  execute(input: { workspaceId: string; spendId: string; costUsd: number }): Promise<void> {
    return this.tx.run(async () => {
      const entry = await this.spend.findById(input.workspaceId, input.spendId);
      if (!entry) throw notFound("Spend reservation");
      const next = settle(entry, toMicros(input.costUsd), this.clock.now());
      if (next.changed) await this.spend.save(next.value);
    });
  }
}
