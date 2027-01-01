"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ApiRequestError } from "@/shared/lib/http";
import { fetchMe, fetchProjects, shellKeys, signOut } from "../api/projects.api";
import { isActive, NAV_ITEMS, navHref, titleFor } from "../model/nav";
import { otherTheme, parseTheme, THEME_STORAGE_KEY, type Theme } from "../model/theme";

/** Controller hook: navigation, project list and persisted theme for the app shell. */
export function useShellController() {
  const pathname = usePathname();
  const projects = useQuery({
    queryKey: shellKeys.projects,
    queryFn: ({ signal }) => fetchProjects(signal),
  });

  // Only feeds the avatar: on failure it is simply not shown, and the projects query handles a 401.
  const me = useQuery({ queryKey: shellKeys.me, queryFn: ({ signal }) => fetchMe(signal) });

  // The shell is the signed-in area: without a session the API answers 401 and the person belongs on /sign-in.
  const router = useRouter();
  const authError =
    projects.error instanceof ApiRequestError && projects.error.status === 401 ? projects.error.code : null;
  useEffect(() => {
    if (authError) router.replace(authError === "SESSION_EXPIRED" ? "/sign-in?reason=expired" : "/sign-in");
  }, [authError, router]);

  const queryClient = useQueryClient();
  const signOutMutation = useMutation({
    mutationFn: signOut,
    onSuccess: () => {
      queryClient.clear(); // the next person at this browser must not see this session's data
      router.replace("/sign-in");
    },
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
      ...item,
      href: navHref(item),
      active: isActive(pathname, item),
    })),
    userName: me.data?.user.displayName ?? null,
    projects: {
      items: projects.data?.items.filter((p) => p.archivedAt === null) ?? [],
      isLoading: projects.isPending,
      error: projects.error?.message ?? null,
      isStale: projects.isError && projects.data !== undefined,
      retry: () => void projects.refetch(),
    },
    theme,
    toggleTheme,
    signOut: {
      run: () => {
        signOutMutation.mutate();
      },
      isPending: signOutMutation.isPending,
      error: signOutMutation.error?.message ?? null,
    },
  };
}

export type ShellController = ReturnType<typeof useShellController>;
