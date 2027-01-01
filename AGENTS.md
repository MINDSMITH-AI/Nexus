# AGENTS.md — rules for every contributor, human or AI

Nexus is a multi-tenant software factory: work items move through governed stages (Intake → Triage → Plan → Build → Verify → Accept → Merge → Release → Live) and agents do the work inside sandboxes, behind human approval gates. Read `docs/architecture/overview.md` and `docs/adr/` before changing structure. These rules are enforced by CI (`pnpm verify`); a rule that is only written here is a bug in the tooling.

## 1. Architecture (non-negotiable)

**Domain-Driven Design, Clean Architecture, vertical feature ownership.**

- A **bounded context** owns its whole slice: `apps/api/src/contexts/<context>/{domain,application,infrastructure,presentation}`. Contexts: `platform` (reference slice), `identity`, `workspaces`, `execution`, `governance`, `integrations`, `notifications` (add a context only through an ADR).
- **Dependency direction, inward only:** `presentation → application → domain`; `infrastructure → application | domain`. `domain` imports nothing from the framework, the ORM, HTTP, or other layers. No `@nestjs/*`, `@prisma/*`, `zod` (use plain TypeScript) in `domain`.
- **Dependency injection is explicit:** `@Inject(TOKEN)` with a token per port; no reliance on decorator metadata, and never inject a concrete infrastructure class into `application`.
- **Use cases** live in `application` (one class per use case, one public `execute`). Controllers are thin: validate (Zod via contracts) → call a use case → map the result. No business rules in controllers, repositories, or React components.
- **Repositories** are interfaces in `domain` (or `application` ports), implemented in `infrastructure`. Prisma types never leave `infrastructure`; map to domain entities at the boundary.
- **Contexts talk through public APIs only:** another context's use-case interface, a domain event, or `packages/contracts`. Never import another context's `domain`, `infrastructure` or `presentation` internals.
- `apps/*` never import each other. `packages/*` never import `apps/*`. Shared code goes to a package only when a **second** consumer exists.

## 2. Contracts and validation

- Every request, response, event and job payload is a Zod schema in `packages/contracts`, shared by api, web and worker. Types are inferred from schemas; no hand-written duplicate types.
- Validate at every trust boundary (HTTP, queue, webhook, file, env). Unknown fields are rejected (`strictObject`); the one exception is a payload whose sender owns its shape (a vendor webhook or API response), after its signature or TLS origin is verified: read only the declared fields and drop the rest. Config is validated at boot and the process fails fast.

## 3. Frontend (`apps/web`, Next.js + TanStack)

- **Controller Hook pattern.** `src/features/<feature>/` contains `api/` (typed calls via `packages/api-client`), `hooks/use<Feature>Controller.ts` (all state, queries, mutations, derived data, handlers), `components/` (presentational, props in, events out) and `model/` (pure types/mappers). Components contain no fetching, no business rules, no `useQuery`.
- Server state is TanStack Query only; no server data in `useState` or global stores. Query keys come from one factory per feature.
- Every screen has real **loading, empty, error, offline and stale** states. WCAG 2.2 AA: real `<button>`/`<a>`, labels, focus order, contrast, reduced motion.
- Design tokens come from `packages/design-system`; no hard-coded colours or spacing in components.

## 4. Data

- PostgreSQL + Prisma (ADR-0003). Schema changes are migrations, reviewed, forward-only and reversible in a documented way; never edit an applied migration. Business tables carry `workspace_id` and `project_id` (tenant scope) and are only read through repositories that apply the scope. Audit tables are append-only.
- No raw SQL outside `infrastructure`, and only parameterised.

## 5. Safety invariants

1. **Typed jobs only.** No endpoint, queue message or tool accepts shell text. Commands are fixed argv built from validated fields.
2. **Model output is a proposal, never an authorization.** Anything an agent wants to do outside its sandbox (push, merge, release, spend) goes through an approval bound to a hash of the exact action.
3. **Never claim done/sent/merged/deployed without the source event** (GitHub, CI, runner). State comes from recorded events, not model text.
4. **Every call is scoped** by `workspaceId + projectId + correlationId`; cross-tenant access is a 404 and has a test with a decoy tenant.
5. **Every external write is idempotent** (idempotency key + stored result) and **audited** (actor, target, outcome, correlation ID).
6. **Budgets and an emergency stop** gate every model call and run; reserve before, settle after.
7. **Secrets** live in a secret store or a 0600 file, never in code, env defaults, logs, prompts, test fixtures or error messages. Redact on output.
8. Authorization is server-side, per use case. The UI hiding a button is not authorization.

## 6. Quality gates (Definition of Done)

A change is done only when all hold, with output shown:

`pnpm verify` = typecheck (strict, `noUncheckedIndexedAccess`) + lint + format + **architecture rules** (`pnpm arch`) + tests.

- Tests at the right layer: unit for domain/use cases (no I/O), integration for repositories (real Postgres via Testcontainers, never a mock DB), contract tests for API schemas, E2E for critical journeys (Playwright). A bug fix starts with a failing test.
- No `any`, no `@ts-ignore`/`@ts-expect-error` without a linked issue, no non-null `!` on external data, no `console.log` (use the logger), no commented-out code, no TODO without an issue link, no unfinished stubs on `main`.
- Errors are typed and mapped once at the edge. Never swallow an error; never return a success shape for a failure.
- Every change updates the docs it touches (`docs/`), and anything architectural gets an ADR.

## 7. Dependencies and tooling

- pnpm workspaces + Turborepo. Node 24 LTS. TypeScript strict everywhere. Add dependencies with the **latest stable** version, pinned exactly (`.npmrc` has `save-exact`); a prerelease or a version a peer dependency rejects needs a note in ADR-0002. Check a package is maintained and necessary before adding it; prefer the platform.
- Do not add a framework, ORM, queue or state library without an ADR.

## 8. Git

- Author and committer are **ALFRED-LUCIFER <alfred.v.paul@gmail.com>** (repo-local config). Never commit as, or with, another identity or email.
- Conventional Commits (`feat(execution): …`), small and reviewable, one concern each. Work on a branch, open a PR, CI must pass; never force-push `main`; never commit secrets or `.env` files.
- Say what was not verified. Never claim a check passed that was not run.

## 9. When unsure

Stop and ask rather than guess on: tenancy and authorization, data deletion, anything that spends money or writes outside the sandbox, and any rule in this file you think is wrong. Propose the change to this file in a PR; do not work around it.
