-- Membership roles follow the Factory design (Settings, People): tech lead, product owner, developer,
-- release owner and platform owner replace the single "approver". An approver could decide every approval,
-- so existing approvers become tech leads, the role that still can.
-- To undo: map the five new roles back to 'approver' and restore the old CHECK.

ALTER TABLE "memberships" DROP CONSTRAINT "memberships_role_valid";
UPDATE "memberships" SET "role" = 'tech_lead' WHERE "role" = 'approver';
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_role_valid" CHECK ("role" IN ('owner', 'admin', 'tech_lead', 'product_owner', 'developer', 'release_owner', 'platform_owner', 'viewer'));
