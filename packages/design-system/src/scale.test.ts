import { describe, expect, it } from "vitest";
import { fontSize, radius, scaleVar, space } from "./scale";
import { themeCss } from "./theme";

describe("scale tokens", () => {
  it("uses the 13.5px design base size", () => {
    expect(fontSize.base).toBe("13.5px");
  });

  it("emits every scale token as a root CSS variable", () => {
    const root = themeCss.split("\n")[0] ?? "";
    for (const [group, tokens] of [
      ["text", fontSize],
      ["space", space],
      ["radius", radius],
    ] as const) {
      for (const [k, v] of Object.entries(tokens)) expect(root).toContain(`--${group}-${k}:${v}`);
    }
    expect(root).toContain("--layout-sidebar:240px");
  });

  it("exposes var() references", () => {
    expect(scaleVar.radius.md).toBe("var(--radius-md)");
    expect(scaleVar.fontFamily.mono).toBe("var(--font-family-mono)");
  });
});
