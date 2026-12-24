# Nexus design reference

Exported from the Claude design artifact (Nexus files only; the unrelated "LIDev Command Center v3" board and the LIDev PRD were left out).
Open any `*.dc.html` in a browser (needs the sibling `support.js`; fonts load from Google Fonts).

| File                    | Surface                                                                                                                       | Target app    |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------- |
| `NEXUS Factory.dc.html` | Customer product: dashboard, work items, runs, gates, inbox, repositories, runners, releases, knowledge, compliance, settings | `apps/web`    |
| `NEXUS Admin.dc.html`   | Operator console: organizations, plans, billing/metering, licences, feature flags, support access, audit                      | `apps/admin`  |
| `NEXUS Mobile.dc.html`  | Phone: approvals, runs, alerts                                                                                                | `apps/mobile` |
| `NEXUS Sign-in.dc.html` | Sign-in / onboarding                                                                                                          | `apps/web`    |

Product requirements live in `docs/product/` (the "Home" PRD v1.1 plus the multi-workspace addendum). Note the PRDs describe the earlier single-owner "Home" product; the designs and `AGENTS.md` describe the multi-tenant factory. Where they differ, the designs and `AGENTS.md` win until a PRD revision says otherwise.

Design tokens in the Factory file (`--agent`, `--human`, `--ok`, `--bad`, light/dark) are to be moved into `packages/design-system`; components must not hard-code them.
