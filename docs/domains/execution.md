# Execution

Owns work items and, later, jobs, runners and sandboxes. Code: `apps/api/src/contexts/execution`. Design: `docs/design/NEXUS Factory.dc.html` (Work items, Gates).

| Rule                                                                                                              | Where                                     |
| ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| A work item moves Intake, Triage, Plan, Build, Verify, Accept, Merge, Release, Live, one stage at a time          | `domain/work-item.ts` (`nextStages`)      |
| Only two moves go back: a failed verification and a rejected acceptance both return to Build                      | `domain/work-item.ts` (`REWORK`)          |
| Every move records the event that caused it (approval, policy, runner, CI, GitHub); a move without one is refused | `domain/work-item.ts` (`transition`)      |
| Intake, Plan, Accept, Merge and Release are gates: only a person's approval moves the item on                     | `domain/work-item.ts` (`allowedSources`)  |
| Policy may pass Plan and Merge for R1 and R2; R3 and R4 always need a person                                      | `domain/work-item.ts` (`POLICY_MAY_PASS`) |
| Agent-owned stages (Triage, Build, Verify) move on machine facts, never on an approval                            | `domain/work-item.ts` (`allowedSources`)  |

Risk tiers are R1 to R4 as in the design, the same scale approvals use (`packages/contracts` `RiskTier`).

HTTP: `POST /v1/work-items`, `GET /v1/work-items?projectId=`, `GET /v1/work-items/:id`. Creating needs `work_item.write` (admin, tech lead, product owner, developer) and is audited; a project of another tenant is a 404.

A person passes a gate with `POST /v1/work-items/:id/gate` (`application/decide-gate.use-case.ts`): the decision is an approval, which is the recorded source of the move in `work_item_transitions` (append-only). For R1 and R2: intake and accept are the product owner's, plan and merge the tech lead's ("code owner" in the design has no role of its own), release the release owner's; R3 and R4 are the tech lead's at every gate; an admin may do all. An R4 merge is refused until a second approver can be recorded.

## Runs

A run is a typed job for an agent stage (triage, build, verify) with a fixed argv; the `jobs` table is the queue (`SELECT … FOR UPDATE SKIP LOCKED`, leased). `POST /v1/work-items/:id/runs` (admin, tech lead, product owner, developer) is idempotent on its key; one active run per item. The run's cap (US$1) is reserved before it starts and the measured cost settled after; a crashed run counts the whole cap. The runner's result moves the item; a failed verification returns it to Build. The emergency stop cancels queued and running jobs, and a cancelled job's result is ignored. `GET /v1/runs`, `POST /v1/runs/:id/cancel`.

The only runner is a fake one (`NEXUS_RUNNER=fake`, refused in production). Without it jobs stay queued.

Not here yet: a real runner and sandbox, policy passing gates, exposing history, the second approver for an R4 merge and the trust score that lets R2 merge by policy.
