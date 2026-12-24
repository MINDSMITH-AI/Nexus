import { darkColors, lightColors } from "./colors";
import { scaleDeclarations } from "./scale";

const declarations = (tokens: Record<string, string>) =>
  Object.entries(tokens)
    .map(([k, v]) => `--${k}:${v}`)
    .join(";");

/** Light colours + scale on `:root`, dark colours under `[data-theme=dark]`. Inject once in the root layout. */
export const themeCss = `:root{${declarations(lightColors)};${scaleDeclarations}}\n[data-theme=dark]{${declarations(darkColors)}}`;
