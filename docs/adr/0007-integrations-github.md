# ADR-0007: Integrations context and the GitHub App

Status: accepted (2027-01-01). Issues #12 and #14.

## Decision

- New bounded context `integrations` (`apps/api/src/contexts/integrations`): GitHub now, Jira and Slack later. Vendor types stay in `infrastructure`; others see the `GitHubClient` port.
- A **GitHub App**, not personal tokens. `GITHUB_APP_ID` and `GITHUB_APP_PRIVATE_KEY_FILE` (mode 0600, checked at boot). No key or token is stored in the database; installation tokens are requested per call.
- One installation per workspace and one workspace per installation. **Linking is an operator command** (`WORKSPACE_ID=… GITHUB_INSTALLATION_ID=… pnpm --filter @nexus/api github:link`), not an endpoint: an installation id is not proof of ownership. Self-service linking needs GitHub's setup flow with user verification.
- Listing and binding repositories is for admins (`project.write`).
- REST with `fetch` and a hand-signed RS256 JWT; no SDK dependency.

## Webhooks (#13)

`POST /v1/webhooks/github` checks `X-Hub-Signature-256` (HMAC-SHA256, constant time) over the raw bytes with the secret in `GITHUB_WEBHOOK_SECRET_FILE` (0600), then reads only `installation.id`. Delivery ids are stored so a replay does nothing; a receipt for a linked installation is audited in its workspace. No payload is stored and nothing acts on events yet.

## Consequences

- The client is tested against a stubbed `fetch`, not against GitHub; the first real App must be checked end to end.
- The App needs only read access to repository metadata for now. Write permissions come with the first push, behind an approval (AGENTS.md 5.2).
