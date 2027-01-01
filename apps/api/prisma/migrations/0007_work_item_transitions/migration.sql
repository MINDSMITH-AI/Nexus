-- Every stage move of a work item and the recorded event that caused it. Append-only.
-- To undo: DROP TABLE "work_item_transitions";

-- CreateTable
CREATE TABLE "work_item_transitions" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "workspace_id" UUID NOT NULL,
    "work_item_id" UUID NOT NULL,
    "from_stage" TEXT NOT NULL,
    "to_stage" TEXT NOT NULL,
    "source_kind" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "work_item_transitions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "work_item_transitions_work_item_id_at_idx" ON "work_item_transitions"("work_item_id", "at");

-- AddForeignKey
ALTER TABLE "work_item_transitions" ADD CONSTRAINT "work_item_transitions_work_item_id_fkey" FOREIGN KEY ("work_item_id") REFERENCES "work_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "work_item_transitions" ADD CONSTRAINT "work_item_transitions_source_valid" CHECK ("source_kind" IN ('approval', 'policy', 'runner', 'ci', 'github') AND length(btrim("source_id")) > 0);

CREATE TRIGGER work_item_transitions_append_only BEFORE UPDATE OR DELETE ON "work_item_transitions"
  FOR EACH ROW EXECUTE FUNCTION nexus_forbid_mutation();
CREATE TRIGGER work_item_transitions_no_truncate BEFORE TRUNCATE ON "work_item_transitions"
  FOR EACH STATEMENT EXECUTE FUNCTION nexus_forbid_mutation();
