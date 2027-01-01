"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchWorkItems, workItemKeys } from "@/features/work-items/api/work-items.api";
import { cancelRun, fetchRuns, runKeys } from "../api/runs.api";

/** Controller hook: the runs, newest first, refreshed while any is still active. */
export function useRunsController() {
  const queryClient = useQueryClient();
  const runs = useQuery({
    queryKey: runKeys.list,
    queryFn: ({ signal }) => fetchRuns(signal),
    refetchInterval: (q) =>
      q.state.data?.items.some((r) => r.state === "queued" || r.state === "running") ? 3_000 : false,
  });
  const items = useQuery({ queryKey: workItemKeys.list(), queryFn: ({ signal }) => fetchWorkItems(signal) });
  const cancel = useMutation({
    mutationFn: cancelRun,
    onSettled: () => queryClient.invalidateQueries({ queryKey: runKeys.list }),
  });
  const titles = new Map(items.data?.items.map((i) => [i.id, i.title]));

  return {
    rows: (runs.data?.items ?? []).map((r) => ({
      id: r.id,
      href: `/work-items/${r.workItemId}`,
      title: titles.get(r.workItemId) ?? r.workItemId,
      kind: r.kind,
      state: r.state,
      error: r.error,
      createdAt: r.createdAt,
      canCancel: r.state === "queued" || r.state === "running",
    })),
    cancel: (id: string) => {
      cancel.mutate(id);
    },
    isCancelling: cancel.isPending,
    cancelError: cancel.error?.message ?? null,
    isLoading: runs.isPending,
    error: runs.error?.message ?? null,
    isStale: runs.isError && runs.data !== undefined,
    retry: () => void runs.refetch(),
  };
}

export type RunsController = ReturnType<typeof useRunsController>;
