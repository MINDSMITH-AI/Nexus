# tests/e2e

Playwright journeys for the critical flows, against the real API, a real PostgreSQL and the production web build.

```bash
pnpm --filter @nexus/e2e exec playwright install chromium   # once
DATABASE_URL=postgresql://nexus:nexus@127.0.0.1:5432/nexus pnpm --filter @nexus/e2e e2e
```

The run migrates the database, seeds one organization with an owner (`pnpm --filter @nexus/api db:seed`, idempotent) and starts the API on 8797 and the web app on 3210, so it never touches a developer's running servers. It is not part of `pnpm verify`; CI runs it as its own job.
