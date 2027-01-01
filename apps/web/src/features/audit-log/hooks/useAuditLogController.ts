"use client";

import { ListAuditQuery } from "@nexus/contracts";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { auditKeys, fetchAudit } from "../api/audit.api";

const EMPTY = { actor: "", outcome: "", correlationId: "" };

/** Controller hook: the audit list and its filters, applied on submit so typing does not refetch. */
export function useAuditLogController() {
  const [filter, setDraft] = useState(EMPTY);
  const [query, setQuery] = useState<ListAuditQuery>({});
  const list = useQuery({
    queryKey: auditKeys.list(query),
    queryFn: ({ signal }) => fetchAudit(query, signal),
  });

  return {
    rows: list.data?.items ?? [],
    filter,
    setFilter: (key: keyof typeof EMPTY, value: string) => {
      setDraft((f) => ({ ...f, [key]: value }));
    },
    apply: () => {
      const filled = Object.entries(filter).filter(([, v]) => v.trim() !== "");
      setQuery(ListAuditQuery.parse(Object.fromEntries(filled)));
    },
    isFiltered: Object.keys(query).length > 0,
    isLoading: list.isPending,
    error: list.error?.message ?? null,
    isStale: list.isError && list.data !== undefined,
    retry: () => void list.refetch(),
  };
}

export type AuditLogController = ReturnType<typeof useAuditLogController>;
