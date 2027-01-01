"use client";

import type { DecideGateRequest } from "@nexus/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { runKeys, startRun } from "@/features/runs/api/runs.api";
import { ApiRequestError } from "@/shared/lib/http";
import { decideGate, fetchWorkItem, workItemKeys } from "../api/work-items.api";
import { stageLine, toRow } from "../model/work-item-view";

const RUNNABLE: ReadonlySet<string> = new Set(["triage", "build", "verify"]);

/** Controller hook: one work item and where it stands on the line. */
export function useWorkItemController(id: string) {
  const query = useQuery({
    queryKey: workItemKeys.detail(id),
    queryFn: ({ signal }) => fetchWorkItem(id, signal),
    // A run moves the item without this page doing anything.
    refetchInterval: (q) => (q.state.data && RUNNABLE.has(q.state.data.stage) ? 5_000 : false),
    retry: (count, error) => !(error instanceof ApiRequestError && error.status === 404) && count < 1,
  });
  const [now] = useState(() => Date.now());
  const queryClient = useQueryClient();
  const decision = useMutation({
    mutationFn: decideGate,
    // Refused or not, the item may no longer be where it was shown.
    onSettled: () => queryClient.invalidateQueries({ queryKey: workItemKeys.all }),
  });
  const start = useMutation({
    mutationFn: startRun,
    onSettled: () => queryClient.invalidateQueries({ queryKey: runKeys.list }),
  });
  const row = query.data ? toRow(query.data, now) : null;
  return {
    run:
      row && RUNNABLE.has(row.stage)
        ? {
            label: `Run ${row.stageName}`,
            isStarting: start.isPending,
            // The stage the run was started for; once the item moves on, the note no longer applies.
            isQueued: start.data?.kind === row.stage && start.data.state === "queued",
            error: start.error?.message ?? null,
            start: () => {
              start.mutate(id);
            },
          }
        : null,
    gate:
      row?.waitsFor === "human"
        ? {
            label: `Approve ${row.stageName}`,
            canReject: row.stage === "accept",
            isDeciding: decision.isPending,
            error: decision.error?.message ?? null,
            decide: (choice: DecideGateRequest["decision"]) => {
              decision.mutate({ id, stage: row.stage, decision: choice });
            },
          }
        : null,
    item: row,
    line: query.data ? stageLine(query.data.stage) : [],
    isLoading: query.isPending,
    notFound: query.error instanceof ApiRequestError && query.error.status === 404,
    error: query.error?.message ?? null,
    isStale: query.isError && query.data !== undefined,
    retry: () => void query.refetch(),
  };
}

export type WorkItemController = ReturnType<typeof useWorkItemController>;
