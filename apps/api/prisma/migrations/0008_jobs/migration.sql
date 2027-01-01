-- Jobs (execution context): typed runs of an agent stage. The table is also the queue.
-- To undo: DROP TABLE "jobs";

-- CreateTable
CREATE TABLE "jobs" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "workspace_id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "work_item_id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "argv" TEXT[] NOT NULL,
    "state" TEXT NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "lease_expires_at" TIMESTAMPTZ(6),
    "error" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMPTZ(6),

    CONSTRAINT "jobs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "jobs_workspace_id_idempotency_key_key" ON "jobs"("workspace_id", "idempotency_key");
CREATE INDEX "jobs_workspace_id_created_at_idx" ON "jobs"("workspace_id", "created_at");
CREATE INDEX "jobs_state_created_at_idx" ON "jobs"("state", "created_at");
-- One active run per work item.
CREATE UNIQUE INDEX "jobs_one_active_per_item" ON "jobs"("work_item_id") WHERE "state" IN ('queued', 'running');

-- AddForeignKey
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_work_item_id_fkey" FOREIGN KEY ("work_item_id") REFERENCES "work_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "jobs" ADD CONSTRAINT "jobs_kind_valid" CHECK ("kind" IN ('triage', 'build', 'verify'));
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_state_valid" CHECK ("state" IN ('queued', 'running', 'succeeded', 'failed', 'cancelled'));
