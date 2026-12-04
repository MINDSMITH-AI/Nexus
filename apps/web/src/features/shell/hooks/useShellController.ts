"use client";

import { useQuery } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { fetchProjects, shellKeys } from "../api/projects.api";
import { isActive, NAV_ITEMS, navHref, titleFor } from "../model/nav";
import { otherTheme, parseTheme, THEME_STORAGE_KEY, type Theme } from "../model/theme";

/** Controller hook: navigation, project list and persisted theme for the app shell. */
export function useShellController() {
  const pathname = usePathname();
  const projects = useQuery({
    queryKey: shellKeys.projects,
    queryFn: ({ signal }) => fetchProjects(signal),
  });

  const [theme, setTheme] = useState<Theme>("light");
  // The boot script already set data-theme before paint; adopt it so React state matches.
  useEffect(() => {
    setTheme(parseTheme(document.documentElement.dataset["theme"] ?? null) ?? "light");
  }, []);

  const toggleTheme = useCallback(() => {
    const next = otherTheme(theme);
    document.documentElement.dataset["theme"] = next;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Storage blocked (private mode): the choice still applies for this session.
    }
    setTheme(next);
  }, [theme]);

  return {
    title: titleFor(pathname),
    nav: NAV_ITEMS.map((item) => ({
      label: item.label,
      href: navHref(item),
      active: isActive(pathname, item),
    })),
    projects: {
      items: projects.data?.items.filter((p) => p.archivedAt === null) ?? [],
      isLoading: projects.isPending,
      error: projects.error?.message ?? null,
      isStale: projects.isError && projects.data !== undefined,
      retry: () => void projects.refetch(),
    },
    theme,
    toggleTheme,
  };
}

export type ShellController = ReturnType<typeof useShellController>;
