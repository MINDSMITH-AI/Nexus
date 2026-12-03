-- Rules the database enforces on its own (defence in depth behind the domain rules).

ALTER TABLE "workspaces" ADD CONSTRAINT "workspaces_slug_valid" CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length("slug") <= 63);
ALTER TABLE "projects" ADD CONSTRAINT "projects_slug_valid" CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length("slug") <= 63);

ALTER TABLE "governance_controls" ADD CONSTRAINT "governance_budget_positive" CHECK ("daily_budget_micros" > 0);
ALTER TABLE "spend_entries" ADD CONSTRAINT "spend_reserved_positive" CHECK ("reserved_micros" > 0);
ALTER TABLE "spend_entries" ADD CONSTRAINT "spend_cost_nonnegative" CHECK ("cost_micros" IS NULL OR "cost_micros" >= 0);
ALTER TABLE "spend_entries" ADD CONSTRAINT "spend_source_valid" CHECK ("source" IN ('AGENT_RUN', 'JOB_DRAFT', 'TRIAGE', 'PLAN', 'REVIEW'));

ALTER TABLE "approvals" ADD CONSTRAINT "approvals_risk_valid" CHECK ("risk_tier" IN ('R0', 'R1', 'R2', 'R3'));
ALTER TABLE "approvals" ADD CONSTRAINT "approvals_status_valid" CHECK ("status" IN ('PENDING', 'APPROVED', 'DENIED', 'EXPIRED', 'EXECUTED', 'FAILED'));

ALTER TABLE "audit_records" ADD CONSTRAINT "audit_outcome_valid" CHECK ("outcome" IN ('SUCCEEDED', 'DENIED', 'FAILED'));

-- audit_records is append-only: reject UPDATE, DELETE and TRUNCATE at the database.
CREATE FUNCTION nexus_forbid_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME USING ERRCODE = 'insufficient_privilege';
END;
$$;

CREATE TRIGGER audit_records_append_only BEFORE UPDATE OR DELETE ON "audit_records"
  FOR EACH ROW EXECUTE FUNCTION nexus_forbid_mutation();
CREATE TRIGGER audit_records_no_truncate BEFORE TRUNCATE ON "audit_records"
  FOR EACH STATEMENT EXECUTE FUNCTION nexus_forbid_mutation();

-- A project's workspace never changes.
CREATE FUNCTION nexus_freeze_project_workspace() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.workspace_id <> OLD.workspace_id THEN
    RAISE EXCEPTION 'a project cannot move between workspaces' USING ERRCODE = 'integrity_constraint_violation';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER projects_freeze_workspace BEFORE UPDATE ON "projects"
  FOR EACH ROW EXECUTE FUNCTION nexus_freeze_project_workspace();
