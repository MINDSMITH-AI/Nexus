# ADR-0004: Tenancy, governance and money

Status: accepted (2026-12-03)

## Context

The predecessor was single-owner: one global emergency stop, one budget, jobs and a separate AI ledger summed together. Nexus is multi-tenant.

## Decision

- **Workspace is the tenant.** Every tenant table carries `workspace_id` (and `project_id` for project data). A repository only returns rows of the caller's workspace; another tenant's id is a 404, indistinguishable from a missing one. Each use case has a decoy-tenant test.
- **Governance is per workspace:** the emergency stop, the daily budget and its day (the workspace's IANA zone, midnight to midnight) are rows keyed by `workspace_id`.
- **One spend ledger.** Every model call and agent run reserves its worst case (`ReserveSpend`) and settles to the measured cost (`SettleSpend`). Unsettled reservations count in full. The previous design counted jobs and the ledger separately; one ledger removes the double-counting rules.
- **Money is integer micro-dollars** (`bigint` columns, `number` in code, safe-integer checked). No floats decide a budget.
- **Locking:** every reservation and stop change takes the workspace's `governance_controls` row `FOR UPDATE` first (approvals take it `FOR SHARE`), so they queue instead of racing. A test proves 8 parallel reservations against a $10 cap admit exactly 3.
- **Approvals bind to the hash of the exact action** (sha256 of canonical JSON, computed in the domain). Order of checks: emergency stop (approve only), already decided, expired, hash mismatch.
- **Atomicity without leaking the ORM:** use cases call `TransactionRunner.run`; `PrismaService` keeps the transaction client in `AsyncLocalStorage`, so every repository used inside joins it. The audit record commits with the change it describes.
- **Cross-context calls** go through exported use cases (`RecordAudit`, `ReserveSpend`, `SettleSpend`, `AssertNotStopped`, `RequestApproval`, `CompleteApproval`) or the in-process `EventBus` (`governance.emergency_stop_changed`, published after commit). Governance reads a workspace's time zone through its own port.
- **Authorization** is a pure function over a `Principal` (roles `admin | approver | viewer` → permissions) called at the top of every use case.

## Known gap

Superseded by ADR-0005: the identity context now resolves the principal from a session cookie. Outside production the `x-dev-*` headers remain a fallback for development and tests. Workspace creation is a use case, not a route, until onboarding exists.
