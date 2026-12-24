/** Colour tokens from the `.nx` block of docs/design/NEXUS Factory.dc.html. Source of truth for both themes. */
export const lightColors = {
  bg: "#f4f6f9",
  side: "#0d1526",
  surface: "#ffffff",
  sunken: "#eef1f5",
  line: "#dce1e8",
  line2: "#c0c8d3",
  ink: "#0f1b33",
  ink2: "#3a4558",
  ink3: "#566175",
  agent: "#1b57c9",
  "agent-bg": "#e6eefd",
  human: "#a34707",
  "human-bg": "#fdeee0",
  "human-solid": "#cf6410",
  ok: "#17703f",
  "ok-bg": "#e1f2e7",
  bad: "#b12f25",
  "bad-bg": "#fbe7e4",
  btn: "#0f1b33",
  "btn-fg": "#ffffff",
  r3: "#566175",
  r4: "#0f1b33",
  rfg: "#ffffff",
  log: "#11151b",
  "log-ink": "#d3d9e1",
  "log-dim": "#8b95a3",
  shadow: "0 1px 2px rgba(20,24,31,.06),0 12px 32px -12px rgba(20,24,31,.25)",
} as const;

export type ColorToken = keyof typeof lightColors;

// The design leaves log-ink/log-dim unchanged in dark (the log pane is dark in both themes).
export const darkColors: Record<ColorToken, string> = {
  bg: "#0e1115",
  side: "#080a0e",
  surface: "#151920",
  sunken: "#1b2029",
  line: "#262c36",
  line2: "#3a424f",
  ink: "#eceff3",
  ink2: "#b9c0ca",
  ink3: "#929ba8",
  agent: "#85adff",
  "agent-bg": "#16284a",
  human: "#f3a765",
  "human-bg": "#38230f",
  "human-solid": "#f3a765",
  ok: "#62cd90",
  "ok-bg": "#112d1d",
  bad: "#f28b81",
  "bad-bg": "#3a1613",
  btn: "#eceff3",
  "btn-fg": "#0e1115",
  r3: "#929ba8",
  r4: "#eceff3",
  rfg: "#0e1115",
  log: "#0a0c10",
  "log-ink": lightColors["log-ink"],
  "log-dim": lightColors["log-dim"],
  shadow: "0 1px 2px rgba(0,0,0,.4),0 16px 36px -12px rgba(0,0,0,.8)",
};

/** CSS custom-property reference, e.g. `color.agent` -> `var(--agent)`. Components use this, never raw values. */
export const color = Object.fromEntries(Object.keys(lightColors).map((k) => [k, `var(--${k})`])) as Record<
  ColorToken,
  string
>;

const block = (selector: string, tokens: Record<string, string>) =>
  `${selector}{${Object.entries(tokens)
    .map(([k, v]) => `--${k}:${v}`)
    .join(";")}}`;

/** Light on `:root`, dark on `[data-theme=dark]`. Inject once in the root layout. */
export const themeCss = `${block(":root", lightColors)}\n${block("[data-theme=dark]", darkColors)}`;
