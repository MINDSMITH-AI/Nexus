# Nexus

A multi-tenant software factory: work items move through governed stages and agents do the work in sandboxes behind human approval gates.

- Rules for every contributor (human or AI): [`AGENTS.md`](AGENTS.md)
- Architecture: [`docs/architecture/overview.md`](docs/architecture/overview.md) and [`docs/adr/`](docs/adr/)

## Run

```bash
nvm use            # Node 24
corepack enable
pnpm install
cp .env.example .env
pnpm --filter @nexus/contracts build
pnpm --filter @nexus/api dev     # http://127.0.0.1:8787/v1/health
pnpm --filter @nexus/web dev     # http://localhost:3000
pnpm verify                      # typecheck + lint + format + architecture rules + tests (needs Docker)
pnpm --filter @nexus/api db:seed # first organization + owner; needs SEED_OWNER_EMAIL and SEED_OWNER_PASSWORD
pnpm --filter @nexus/e2e e2e     # browser journeys, see tests/e2e/README.md
```

## Layout

`apps/` api, web (worker, mobile, admin are placeholders) · `packages/` contracts, plus placeholders · `infrastructure/` · `tests/` · `docs/`
