# packages/ui

Shared presentational React components (no data fetching): `Button`, `Badge` (agent, human, ok, bad, R3, R4), `Card`.

Styled only with design-system variables. Inject `themeCss` (from `@nexus/design-system`) and `uiCss` once in the root layout. Animation is gated by `prefers-reduced-motion: no-preference`. Consumed as TypeScript source; Next needs `transpilePackages`.
