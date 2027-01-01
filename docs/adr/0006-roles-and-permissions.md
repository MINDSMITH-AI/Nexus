# ADR-0006: Roles and permissions per workspace

Status: accepted (owner decision, 2026-12-24). Issue #10.

## Context

The Factory design (Settings, People) names seven roles and what each may do. The code carried three (`admin`, `approver`, `viewer`) from the earlier engine, with one coarse "may decide approvals" permission.

## Decision

- **Roles:** `admin`, `tech_lead`, `product_owner`, `developer`, `release_owner`, `platform_owner`, `viewer`. A membership may also be `owner` (at least one per organization); an owner signs in as `admin`.
- **Permissions are checked server-side in each use case** (`authorize(principal, permission)` in `shared/domain/principal.ts`), never in controllers or the UI. The whole role to permission matrix is one table with a test that writes it out again.

| Role           | Design says                   | Permissions today                                          |
| -------------- | ----------------------------- | ---------------------------------------------------------- |
| Admin          | Everything                    | all                                                        |
| Tech lead      | Plan approval, R3 and R4      | read, decide approvals, decide R3 and R4                   |
| Product owner  | Readiness, acceptance         | read, decide approvals (R1, R2)                            |
| Developer      | Permission prompts, take over | read, decide approvals (R1, R2)                            |
| Release owner  | Release go or no-go           | read, decide approvals (R1, R2)                            |
| Platform owner | Harness and gate changes      | read, decide approvals (R1, R2), emergency stop and budget |
| Viewer         | Read only                     | read                                                       |

- **R3 and R4 approvals** are decided only by a tech lead or an admin, approve or deny.
- **Migration `0005_member_roles`:** existing `approver` memberships become `tech_lead`, the role that keeps what an approver could do.

## Audit log (owner decision, 2027-01-01)

Reading the audit log (`audit.read`, `GET /v1/audit`) is for admins and tech leads only.

## Work item gates (2027-01-01)

The narrowing announced below, for work item gates: R1 and R2 gates need the gate owner's permission (`gate.*`); developers and platform owners have none. R3 and R4 stay with tech lead and admin.

## Consequences

- Approvals do not yet carry a kind (plan, acceptance, release, permission prompt), so the four deciding roles below tech lead can each decide any R1 or R2 approval. When gates arrive with the execution context, each kind gets its own permission and this table narrows; it must not widen without a new ADR.
- Seats (a viewer is free, other roles take a seat) are not modelled yet.
- Project-level access ("Project access" in the design) is not modelled yet: a role applies to the whole workspace.
