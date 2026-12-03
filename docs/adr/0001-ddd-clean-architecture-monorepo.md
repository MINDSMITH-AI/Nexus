# ADR-0001: DDD monorepo with Clean Architecture

Status: accepted

## Context

Nexus is an enterprise multi-tenant factory with long-lived business rules (approvals, budgets, stage gates) and several clients (web, mobile, admin) plus background workers. The predecessor (Fort-Nexus) grouped code by feature but mixed HTTP, persistence and rules in the same files, which made rules hard to test and tenancy hard to audit.

## Decision

pnpm + Turborepo monorepo. The API is organized by bounded context, each with `domain / application / infrastructure / presentation` and inward-only dependencies, enforced by dependency-cruiser in CI. Contracts are Zod schemas shared by all apps. The web app uses Controller Hooks with TanStack Query.

## Consequences

More files per feature, in exchange for pure unit-testable rules, swappable infrastructure, and rules the build enforces instead of reviews.
