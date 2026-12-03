# ADR-0002: Stack and pinned versions

Status: accepted (2026-12-03)

All dependencies are the latest **stable** release at creation, pinned exactly. Deviations:

| Package         | Pinned   | Why not newer                                                                                      |
| --------------- | -------- | -------------------------------------------------------------------------------------------------- |
| TypeScript      | 6.0.3    | 7.x exists, but `typescript-eslint` 8.74 supports `<6.1.0`. Move to 7 when typescript-eslint does. |
| Prisma + client | 7.10.1   | `latest` on npm is `8.0.0-rc`; a prerelease is not used.                                           |
| `@types/node`   | 24.x     | Matches the Node 24 LTS runtime (not 26).                                                          |
| `nestjs-zod`    | not used | Its peer range stops at Nest 11. A 15-line `ZodValidationPipe` replaces it.                        |

Core: Node 24, NestJS 12 (Fastify adapter, ESM), Next.js 16, React 19, TanStack Query, Zod 4, Vitest, ESLint 10 (strict type-checked), Prettier, dependency-cruiser, Turborepo.

Dependency injection uses explicit `@Inject(TOKEN)` everywhere, so no decorator metadata is needed and ports (interfaces) can be injected without leaking implementations.
