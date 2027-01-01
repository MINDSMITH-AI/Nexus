"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchGovernance, governanceKeys } from "@/features/settings/api/governance.api";
import { toSettingsView } from "@/features/settings/model/settings-view";
import { fetchWorkItems, workItemKeys } from "@/features/work-items/api/work-items.api";
import { toDashboard } from "../model/dashboard-view";

/** Controller hook: work on the line and today's spend. */
export function useDashboardController() {
  const list = useQuery({ queryKey: workItemKeys.list(), queryFn: ({ signal }) => fetchWorkItems(signal) });
  const budget = useQuery({
    queryKey: governanceKeys.status,
    queryFn: ({ signal }) => fetchGovernance(signal),
  });
  const items = list.data?.items ?? [];
  const safety = budget.data ? toSettingsView(budget.data) : null;

  return {
    ...toDashboard(items),
    hasAny: items.length > 0,
    isLoading: list.isPending,
    error: list.error?.message ?? null,
    isStale: list.isError && list.data !== undefined,
    retry: () => {
      void list.refetch();
      void budget.refetch();
    },
    spend: safety && { spent: safety.spent, cap: `$${safety.cap}` },
  };
}

export type DashboardController = ReturnType<typeof useDashboardController>;
