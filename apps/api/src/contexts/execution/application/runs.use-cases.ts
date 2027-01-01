import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { EVENT_BUS, type EventBus } from "../../../shared/application/event-bus.js";
import {
  TRANSACTION_RUNNER,
  type TransactionRunner,
} from "../../../shared/application/transaction-runner.js";
import { CLOCK, type Clock } from "../../../shared/domain/clock.js";
import { notFound } from "../../../shared/domain/errors.js";
import { actorOf, authorize, type CallContext } from "../../../shared/domain/principal.js";
import {
  AssertNotStoppedUseCase,
  type EmergencyStopChanged,
} from "../../governance/application/emergency-stop.use-cases.js";
import { RecordAuditUseCase } from "../../governance/application/record-audit.use-case.js";
import { cancel, newJob, type Job } from "../domain/job.js";
import {
  JOB_REPOSITORY,
  WORK_ITEM_REPOSITORY,
  type JobRepository,
  type WorkItemRepository,
} from "../domain/repositories.js";

@Injectable()
export class StartRunUseCase {
  constructor(
    @Inject(WORK_ITEM_REPOSITORY) private readonly workItems: WorkItemRepository,
    @Inject(JOB_REPOSITORY) private readonly jobs: JobRepository,
    @Inject(AssertNotStoppedUseCase) private readonly notStopped: AssertNotStoppedUseCase,
    @Inject(TRANSACTION_RUNNER) private readonly tx: TransactionRunner,
    @Inject(RecordAuditUseCase) private readonly audit: RecordAuditUseCase,
  ) {}

  execute(ctx: CallContext, input: { workItemId: string; idempotencyKey: string }): Promise<Job> {
    authorize(ctx.principal, "work_item.write");
    const { workspaceId } = ctx.principal;
    return this.tx.run(async () => {
      await this.notStopped.execute(workspaceId);
      const item = await this.workItems.findInWorkspace(workspaceId, input.workItemId);
      if (!item) throw notFound("Work item");
      const { job, created } = await this.jobs.insertIfAbsent(newJob(item, input.idempotencyKey));
      if (created)
        await this.audit.execute({
          workspaceId,
          actor: actorOf(ctx.principal),
          action: "job.start",
          resourceType: "job",
          resourceId: job.id,
          correlationId: ctx.correlationId,
          metadata: { workItemId: item.id, kind: job.kind },
        });
      return job;
    });
  }
}

@Injectable()
export class CancelRunUseCase {
  constructor(
    @Inject(JOB_REPOSITORY) private readonly jobs: JobRepository,
    @Inject(TRANSACTION_RUNNER) private readonly tx: TransactionRunner,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(RecordAuditUseCase) private readonly audit: RecordAuditUseCase,
  ) {}

  execute(ctx: CallContext, jobId: string): Promise<Job> {
    authorize(ctx.principal, "work_item.write");
    const { workspaceId } = ctx.principal;
    return this.tx.run(async () => {
      const job = await this.jobs.findForUpdate(workspaceId, jobId);
      if (!job) throw notFound("Run");
      const cancelled = cancel(job, this.clock.now());
      await this.jobs.save(cancelled);
      await this.audit.execute({
        workspaceId,
        actor: actorOf(ctx.principal),
        action: "job.cancel",
        resourceType: "job",
        resourceId: job.id,
        correlationId: ctx.correlationId,
      });
      return cancelled;
    });
  }
}

@Injectable()
export class ListRunsUseCase {
  constructor(@Inject(JOB_REPOSITORY) private readonly jobs: JobRepository) {}

  execute(ctx: CallContext): Promise<Job[]> {
    authorize(ctx.principal, "workspace.read");
    return this.jobs.listInWorkspace(ctx.principal.workspaceId);
  }
}

/** An engaged emergency stop cancels every queued and running job of that workspace. */
@Injectable()
export class CancelRunsOnStop implements OnModuleInit {
  constructor(
    @Inject(EVENT_BUS) private readonly events: EventBus,
    @Inject(JOB_REPOSITORY) private readonly jobs: JobRepository,
    @Inject(TRANSACTION_RUNNER) private readonly tx: TransactionRunner,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(RecordAuditUseCase) private readonly audit: RecordAuditUseCase,
  ) {}

  onModuleInit(): void {
    this.events.subscribe<EmergencyStopChanged>("governance.emergency_stop_changed", async (e) => {
      if (!e.engaged) return;
      await this.tx.run(async () => {
        for (const job of await this.jobs.listActiveForUpdate(e.workspaceId)) {
          await this.jobs.save(cancel(job, this.clock.now()));
          await this.audit.execute({
            workspaceId: e.workspaceId,
            actor: "system:execution",
            action: "job.cancel",
            resourceType: "job",
            resourceId: job.id,
            correlationId: e.correlationId,
            metadata: { reason: "emergency_stop" },
          });
        }
      });
    });
  }
}
