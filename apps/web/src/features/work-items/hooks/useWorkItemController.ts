"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ApiRequestError } from "@/shared/lib/http";
import { fetchWorkItem, workItemKeys } from "../api/work-items.api";
import { stageLine, toRow } from "../model/work-item-view";

/** Controller hook: one work item and where it stands on the line. */
export function useWorkItemController(id: string) {
  const query = useQuery({
    queryKey: workItemKeys.detail(id),
    queryFn: ({ signal }) => fetchWorkItem(id, signal),
    retry: (count, error) => !(error instanceof ApiRequestError && error.status === 404) && count < 1,
  });
  const [now] = useState(() => Date.now());
  return {
    item: query.data ? toRow(query.data, now) : null,
    line: query.data ? stageLine(query.data.stage) : [],
    isLoading: query.isPending,
    notFound: query.error instanceof ApiRequestError && query.error.status === 404,
    error: query.error?.message ?? null,
    isStale: query.isError && query.data !== undefined,
    retry: () => void query.refetch(),
  };
}

export type WorkItemController = ReturnType<typeof useWorkItemController>;
