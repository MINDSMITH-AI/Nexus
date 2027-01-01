# Governance

Owns the safety controls every other context must respect. Code: `apps/api/src/contexts/governance`. Decision record: ADR-0004.

| Rule                                                                                                                         | Where                                               |
| ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Emergency stop refuses new work, new spend and approvals to approve; a deny still works; repeating the state records nothing | `domain/controls.ts`, `approval.ts`                 |
| Daily cap in whole cents, at least $0.01; day = workspace local midnight to midnight (23 h / 25 h on DST days)               | `domain/controls.ts`, `day-window.ts`               |
| A reservation counts in full until settled; settles once; parallel reservations can't overshoot                              | `domain/spend.ts`, `application/spend.use-cases.ts` |
| An approval is bound to a server-computed action hash and expires                                                            | `domain/approval.ts`                                |
| Only an approved action records its outcome, once                                                                            | `domain/approval.ts` (`complete`)                   |
| The audit log is append-only at the database                                                                                 | migration `0002_constraints`                        |

HTTP: `GET /v1/governance`, `PUT /v1/governance/emergency-stop`, `PUT /v1/governance/budget`, `GET /v1/approvals`, `POST /v1/approvals/:id/decision`, `GET /v1/audit` (admins and tech leads).

Not here yet (comes with `execution`): cancelling queued and running jobs when the stop engages (subscribe to `governance.emergency_stop_changed`), reserving an agent run's cap, requesting approval for a push.
