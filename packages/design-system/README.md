# packages/design-system

Design tokens from the Nexus design (`docs/design/NEXUS Factory.dc.html`, `.nx` block).

- `lightColors` / `darkColors`: typed colour tokens; a test enforces parity and WCAG AA contrast.
- `color.<token>`: `var(--token)` reference for components. Never hard-code colour values.
- `themeCss`: CSS variables, light on `:root`, dark under `[data-theme=dark]`. Inject once in the root layout.

Consumed as TypeScript source (`exports` points at `src/`); Next needs `transpilePackages`.
