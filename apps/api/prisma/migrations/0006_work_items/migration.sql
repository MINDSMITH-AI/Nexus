-- Work items (execution context): tenant-scoped by workspace_id and project_id.
-- To undo: DROP TABLE "work_items".

-- CreateTable
CREATE TABLE "work_items" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "workspace_id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "risk_tier" TEXT NOT NULL,
    "stage" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "work_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "work_items_workspace_id_project_id_created_at_idx" ON "work_items"("workspace_id", "project_id", "created_at");

-- AddForeignKey
ALTER TABLE "work_items" ADD CONSTRAINT "work_items_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Rules the database enforces on its own (defence in depth behind the domain rules).
ALTER TABLE "work_items" ADD CONSTRAINT "work_items_title_length" CHECK (length(btrim("title")) BETWEEN 1 AND 200);
ALTER TABLE "work_items" ADD CONSTRAINT "work_items_risk_valid" CHECK ("risk_tier" IN ('R1', 'R2', 'R3', 'R4'));
ALTER TABLE "work_items" ADD CONSTRAINT "work_items_stage_valid" CHECK ("stage" IN ('intake', 'triage', 'plan', 'build', 'verify', 'accept', 'merge', 'release', 'live'));
