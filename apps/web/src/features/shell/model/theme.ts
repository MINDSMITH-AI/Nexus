export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "nexus-theme";

export const parseTheme = (value: string | null): Theme | null =>
  value === "light" || value === "dark" ? value : null;

export const otherTheme = (theme: Theme): Theme => (theme === "dark" ? "light" : "dark");

/** Runs before first paint so a saved (or OS) dark preference never flashes light. */
export const themeBootScript = `try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){}`;
