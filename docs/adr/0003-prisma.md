# ADR-0003: Prisma for persistence

Status: accepted

## Context

The predecessor used Drizzle with hand-written SQL migrations. Here the domain is separate from persistence, so the ORM is an infrastructure detail behind repository interfaces.

## Decision

Prisma 7 with the `pg` driver adapter and PostgreSQL. Reasons: first-class NestJS usage, generated types for the infrastructure layer only, a reviewable migration workflow, and raw SQL migrations where needed (append-only audit triggers, `uuidv7()` defaults on PostgreSQL 18).

Rules: Prisma types never leave `infrastructure` (enforced by `pnpm arch`); repositories map to domain entities; every tenant table has `workspace_id` and `project_id`; integration tests use a real Postgres via Testcontainers.

## Alternative considered

Drizzle (already proven in the predecessor). Rejected for now because the team wants one conventional Nest + Prisma path; revisit only through a new ADR.
