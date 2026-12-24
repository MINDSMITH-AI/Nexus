import { describe, expect, it } from "vitest";
import { darkColors, lightColors, type ColorToken } from "./colors";
import { themeCss } from "./theme";

const channel = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const luminance = (hex: string) => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi = 0, lo = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const pairs: [ColorToken, ColorToken][] = [
  ["ink", "bg"],
  ["ink", "surface"],
  ["ink2", "surface"],
  ["ink3", "surface"],
  ["agent", "agent-bg"],
  ["human", "human-bg"],
  ["ok", "ok-bg"],
  ["bad", "bad-bg"],
  ["btn-fg", "btn"],
  ["rfg", "r3"],
  ["rfg", "r4"],
  ["log-ink", "log"],
  ["side-ink", "side"],
  ["side-ink2", "side"],
  ["side-ink3", "side"],
];

describe("colour tokens", () => {
  it("has a dark counterpart for every light token and no extras", () => {
    expect(Object.keys(darkColors).sort()).toEqual(Object.keys(lightColors).sort());
  });

  it.each([
    ["light", lightColors],
    ["dark", darkColors],
  ] as const)("%s theme meets WCAG AA (4.5:1) for text pairs", (_name, theme) => {
    for (const [fg, bg] of pairs) {
      expect(contrast(theme[fg], theme[bg]), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("emits light on :root and dark under data-theme=dark", () => {
    expect(themeCss).toContain(":root{--bg:#f4f6f9");
    expect(themeCss).toContain("[data-theme=dark]{--bg:#0e1115");
  });
});
