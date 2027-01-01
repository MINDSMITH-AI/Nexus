# Architecture overview

Domain-Driven Design monorepo with Clean Architecture and vertical feature ownership (ADR-0001).

```
apps/api/src/contexts/<context>/
  domain/          entities, value objects, domain events, repository interfaces. Pure TypeScript.
  application/     use cases (one class, one execute), ports to the outside world.
  infrastructure/  Prisma repositories, GitHub client, queue, sandbox adapters.
  presentation/    Nest controllers, mappers. Validate with @nexus/contracts, call a use case.
```

Dependencies point inward: `presentation → application → domain`; `infrastructure → application | domain`. `pnpm arch` enforces this and fails CI on a violation.

## Bounded contexts

| Context         | Owns                                                                           |
| --------------- | ------------------------------------------------------------------------------ |
| `platform`      | Health, readiness. The reference slice: copy its shape for new use cases.      |
| `identity`      | Users, sessions, organizations, seats, roles.                                  |
| `workspaces`    | Workspaces, projects, repository binding, project access.                      |
| `execution`     | Work items, stages, jobs, runners, sandboxes, repair loop.                     |
| `governance`    | Approvals (action-hash bound), risk tiers, budgets, emergency stop, audit log. |
| `integrations`  | GitHub (and later Jira/Slack) adapters and webhooks (ADR-0007).                |
| `notifications` | Inbox, alerts.                                                                 |

Contexts call each other only through application-level interfaces, domain events or `@nexus/contracts`.

## Frontend

`apps/web` (Next.js) uses the Controller Hook pattern per feature: `api/` (typed calls) → `hooks/use<Feature>Controller` (state, queries, mutations) → `components/` (presentational). TanStack Query owns server state. See `src/features/health` for the reference. Routes under `app/(app)/` render inside the shell and need a session (a 401 sends the browser to `/sign-in`); `/sign-in` (`src/features/sign-in`) sits outside it. Screens so far: Repositories (`src/features/repositories`), Runs (`src/features/runs`), Audit log (`src/features/audit-log`), Inbox with approvals (`src/features/inbox`), Dashboard (`src/features/dashboard`), Work items list and detail (`src/features/work-items`), Settings with emergency stop and daily budget (`src/features/settings`). The browser calls the API only through `/api/*` on the web origin.

## Where the engine comes from

The execution and governance logic is ported from the earlier Fort-Nexus repository (tag `pre-factory-cleanup` and branch `chore/factory-cleanup`). It is **rewritten into these layers**, with its tests, one context at a time, not copied as-is. Done: workspaces + governance. Next: integrations (GitHub) → execution (jobs, runner, sandbox, repair loop) → identity.

## Cross-cutting

- `shared/domain`: `DomainError`, `Principal` + permissions, `Clock`. `shared/application`: `TransactionRunner`, `EventBus`, `PrincipalResolver`. `shared/infrastructure`: Prisma (transactions via `AsyncLocalStorage`), clock, in-process event bus. `shared/http`: principal guard, error filter, Zod pipe.
- Tests: `src/**/*.test.ts` are pure unit tests; `test/**` run against a real PostgreSQL 18 (Testcontainers, every migration applied). Docker must be running. On Colima: `DOCKER_HOST=unix://$HOME/.colima/default/docker.sock TESTCONTAINERS_RYUK_DISABLED=true pnpm verify` (Turborepo passes both variables through).
