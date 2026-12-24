-- Risk tiers follow the Factory design: R1 (labels, layout) to R4 (payments, security, migrations).
-- The earlier scale was R0 to R3; each tier moves up one, keeping the order.
-- To undo: shift back with the same CASE reversed and restore the old CHECK.

ALTER TABLE "approvals" DROP CONSTRAINT "approvals_risk_valid";
UPDATE "approvals" SET "risk_tier" = CASE "risk_tier"
  WHEN 'R3' THEN 'R4' WHEN 'R2' THEN 'R3' WHEN 'R1' THEN 'R2' WHEN 'R0' THEN 'R1' END;
ALTER TABLE "approvals" ADD CONSTRAINT "approvals_risk_valid" CHECK ("risk_tier" IN ('R1', 'R2', 'R3', 'R4'));
