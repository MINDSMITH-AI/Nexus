/** Non-colour tokens, taken from the Factory design (13.5px base, radii 3-10px, 4px spacing grid). Shadow lives with the theme colours. */
export const fontSize = {
  xs: "11px",
  sm: "12px",
  base: "13.5px",
  md: "14px",
  lg: "15px",
  xl: "17px",
  "2xl": "24px",
  "3xl": "30px",
} as const;
export const space = {
  1: "4px",
  2: "8px",
  3: "12px",
  4: "16px",
  5: "20px",
  6: "24px",
  8: "32px",
  10: "40px",
} as const;
export const radius = { xs: "3px", sm: "4px", md: "6px", lg: "8px", xl: "10px", full: "50%" } as const;
export const layout = { sidebarWidth: "240px" } as const;

/** `--font-sans` / `--font-mono` are set by next/font in apps/web; the fallbacks match the design. */
export const fontFamily = {
  sans: "var(--font-sans), system-ui, -apple-system, 'Segoe UI', sans-serif",
  mono: "var(--font-mono), ui-monospace, 'SF Mono', Menlo, Consolas, monospace",
} as const;

const vars = (prefix: string, tokens: Record<string, string>) =>
  Object.entries(tokens).map(([k, v]) => `--${prefix}-${k}:${v}`);

/** Declarations (no selector) appended to `:root` by themeCss. */
export const scaleDeclarations = [
  ...vars("text", fontSize),
  ...vars("space", space),
  ...vars("radius", radius),
  ...vars("layout", { sidebar: layout.sidebarWidth }),
  `--font-family-sans:${fontFamily.sans}`,
  `--font-family-mono:${fontFamily.mono}`,
].join(";");

/** `var()` references for components. */
export const scaleVar = {
  fontSize: Object.fromEntries(Object.keys(fontSize).map((k) => [k, `var(--text-${k})`])) as Record<
    keyof typeof fontSize,
    string
  >,
  space: Object.fromEntries(Object.keys(space).map((k) => [k, `var(--space-${k})`])) as Record<
    keyof typeof space,
    string
  >,
  radius: Object.fromEntries(Object.keys(radius).map((k) => [k, `var(--radius-${k})`])) as Record<
    keyof typeof radius,
    string
  >,
  fontFamily: { sans: "var(--font-family-sans)", mono: "var(--font-family-mono)" },
};
