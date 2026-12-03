"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchHealth, healthKeys } from "../api/health.api";
import { toHealthView } from "../model/health-view";

/** Controller hook: all state, data and handlers for the health screen. Components stay presentational. */
export function useHealthController() {
  const query = useQuery({
    queryKey: healthKeys.all,
    queryFn: ({ signal }) => fetchHealth(signal),
    refetchInterval: 30_000,
  });
  return {
    view: query.data ? toHealthView(query.data) : null,
    isLoading: query.isPending,
    error: query.error?.message ?? null,
    isStale: query.isError && query.data !== undefined,
    retry: () => void query.refetch(),
  };
}
