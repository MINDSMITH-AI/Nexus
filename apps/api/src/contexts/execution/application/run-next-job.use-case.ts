import { Inject, Injectable } from "@nestjs/common";
import {
  TRANSACTION_RUNNER,
  type TransactionRunner,
} from "../../../shared/application/transaction-runner.js";
import { CLOCK, type Clock } from "../../../shared/domain/clock.js";
import { DomainError } from "../../../shared/domain/errors.js";
import { RecordAuditUseCase } from "../../governance/application/record-audit.use-case.js";
import { ReserveSpendUseCase, SettleSpendUseCase } from "../../governance/application/spend.use-cases.js";
import { finish, type Job } from "../domain/job.js";
import {
  JOB_REPOSITORY,
  WORK_ITEM_REPOSITORY,
  type JobRepository,
  type WorkItemRepository,
} from "../domain/repositories.js";
import type { Runner, RunResult } from "../domain/runner.js";
import { nextStages, transition } from "../domain/work-item.js";

/** The most one run may cost; reserved before it starts. */
const RUN_CAP_USD = 1;
const LEASE_MS = 10 * 60_000;

/**
 * The worker's step: claim a job, reserve its cap, run it, settle the measured cost, and let the runner's result
 * move the work item. Called by the process that drives the queue, never over HTTP.
 */
@Injectable()
export class RunNextJobUseCase {
  constructor(
    @Inject(JOB_REPOSITORY) private readonly jobs: JobRepository,
    @Inject(WORK_ITEM_REPOSITORY) private readonly workItems: WorkItemRepository,
    @Inject(ReserveSpendUseCase) private readonly reserve: ReserveSpendUseCase,
    @Inject(SettleSpendUseCase) private readonly settle: SettleSpendUseCase,
    @Inject(TRANSACTION_RUNNER) private readonly tx: TransactionRunner,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(RecordAuditUseCase) private readonly audit: RecordAuditUseCase,
  ) {}

  /** The id of the job it handled, or null when there is nothing to do or no runner. */
  async execute(runner: Runner | null): Promise<string | null> {
    if (!runner) return null;
    const job = await this.jobs.claimNext(this.clock.now(), LEASE_MS);
    if (!job) return null;
    const { workspaceId, projectId } = job;

    let spendId: string;
    try {
      ({ spendId } = await this.reserve.execute({
        workspaceId,
        projectId,
        source: "AGENT_RUN",
        sourceId: job.id,
        maxUsd: RUN_CAP_USD,
      }));
    } catch (error) {
      if (!(error instanceof DomainError)) throw error;
      await this.complete(job, { ok: false, costUsd: 0 }, error.message);
      return job.id;
    }

    let result: RunResult;
    let failure: string | null = null;
    try {
      result = await runner.run(job);
      if (!result.ok) failure = "The run failed";
    } catch {
      // The cost of a crashed run is unknown, so the whole cap counts against the budget.
      result = { ok: false, costUsd: RUN_CAP_USD };
      failure = "The runner crashed";
    }
    await this.settle.execute({ workspaceId, spendId, costUsd: result.costUsd });
    await this.complete(job, result, failure);
    return job.id;
  }

  private complete(claimed: Job, result: RunResult, error: string | null): Promise<void> {
    const { workspaceId, id } = claimed;
    return this.tx.run(async () => {
      const job = await this.jobs.findForUpdate(workspaceId, id);
      // Cancelled while it ran: the result is not used.
      if (job?.state !== "running") return;
      const done = finish(job, result.ok, this.clock.now(), error);
      await this.jobs.save(done);
      const item = await this.workItems.findInWorkspace(workspaceId, job.workItemId);
      if (item?.stage === job.kind) {
        const [forward, back] = nextStages(item.stage);
        const to = result.ok ? forward : job.kind === "verify" ? back : undefined;
        if (to) await this.workItems.saveMove(transition(item, to, { kind: "runner", id }, this.clock.now()));
      }
      await this.audit.execute({
        workspaceId,
        actor: "system:execution",
        action: "job.finish",
        resourceType: "job",
        resourceId: id,
        correlationId: id,
        outcome: result.ok ? "SUCCEEDED" : "FAILED",
        metadata: { workItemId: job.workItemId, kind: job.kind },
      });
    });
  }
}
