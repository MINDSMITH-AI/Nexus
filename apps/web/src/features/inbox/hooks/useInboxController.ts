"use client";

import type { DecideApprovalRequest } from "@nexus/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { decideApproval, fetchPendingApprovals, inboxKeys } from "../api/inbox.api";
import { toApprovalView } from "../model/inbox-view";

/** Controller hook: pending approvals, the selected one and the decision on it. */
export function useInboxController() {
  const queryClient = useQueryClient();
  const list = useQuery({
    queryKey: inboxKeys.pending,
    queryFn: ({ signal }) => fetchPendingApprovals(signal),
    refetchInterval: 30_000,
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const decision = useMutation({
    mutationFn: decideApproval,
    // Refused or not, the list may have changed: expired, or decided by someone else.
    onSettled: () => queryClient.invalidateQueries({ queryKey: inboxKeys.pending }),
  });

  // Time as of the last load, so an approval that lapsed since shows as expired after the next refresh.
  const items = (list.data?.items ?? []).map((a) => toApprovalView(a, list.dataUpdatedAt));
  const selected = items.find((i) => i.id === selectedId) ?? items[0] ?? null;

  return {
    items,
    selected,
    select: (id: string) => {
      decision.reset();
      setSelectedId(id);
    },
    isLoading: list.isPending,
    error: list.error?.message ?? null,
    isStale: list.isError && list.data !== undefined,
    retry: () => void list.refetch(),
    decide: (choice: DecideApprovalRequest["decision"]) => {
      if (!selected || decision.isPending) return;
      // Pin the selection: a refresh must not move the buttons onto another approval.
      setSelectedId(selected.id);
      decision.mutate({ id: selected.id, decision: choice, actionHash: selected.actionHash });
    },
    isDeciding: decision.isPending,
    decisionError: decision.error?.message ?? null,
  };
}

export type InboxController = ReturnType<typeof useInboxController>;
