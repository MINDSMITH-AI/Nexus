# Product requirements

The three `NEXUS_*.md` files are an earlier, **single-owner "Nexus Home"** product: a solo founder, self-hosted on a home computer (PRD front matter: `product_owner: Solo founder / developer`, `deployment_default: Self-hosted on user's home computer`). The PRD lists "Enterprise multi-tenancy / client white-labeling" as out of scope (v1.1, section 2).

The repository, `AGENTS.md` and `docs/design/` describe a **multi-tenant software factory**: organizations and workspaces, roles and seats, an operator Admin console (plans, licences, support access), hosted and self-managed runners.

## Precedence

1. `AGENTS.md` and accepted ADRs in `docs/adr/`
2. `docs/design/` (screens and flows)
3. These PRDs, only where they do not conflict with 1 or 2

## What still applies from the PRDs

Delivery stages and ENG work packages (section 16), workflow and run lifecycles (8), approvals bound to an action hash, safety and audit rules, NFRs and SLOs (12), and the Gherkin suite (14) as a source for acceptance criteria.

## What is superseded

| PRD says                                               | Now                                                                     |
| ------------------------------------------------------ | ----------------------------------------------------------------------- |
| Single owner, one account                              | Organizations, memberships and roles (identity context)                 |
| Runs on the owner's home host only                     | Runners are per workspace; hosted and self-managed (Admin design)       |
| `Dev \| Business` workspace switcher (addendum CR-001) | Workspaces and projects are tenant scopes (`workspaceId` + `projectId`) |
| Folder layout in section 16.3 (`nexus-home/`)          | The existing monorepo layout (ADR-0001)                                 |
| Business/research/n8n agents in V1A to V2              | Out of the factory MVP; revisit through a new ADR and PRD revision      |

Open: a revised PRD for the factory product has not been written. Until it is, new work cites the issue, the design screen and the relevant ADR.
