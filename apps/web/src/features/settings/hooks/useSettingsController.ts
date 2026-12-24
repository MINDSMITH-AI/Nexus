"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { fetchGovernance, governanceKeys, setDailyBudget, setEmergencyStop } from "../api/governance.api";
import { parseCap, toSettingsView } from "../model/settings-view";

/** Controller hook: the workspace's safety controls (emergency stop, daily budget). */
export function useSettingsController() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: governanceKeys.status,
    queryFn: ({ signal }) => fetchGovernance(signal),
  });
  const adopt = (data: Awaited<ReturnType<typeof fetchGovernance>>) => {
    queryClient.setQueryData(governanceKeys.status, data);
  };

  const [confirming, setConfirming] = useState(false);
  const stop = useMutation({
    mutationFn: setEmergencyStop,
    onSuccess: adopt,
    onSettled: () => {
      setConfirming(false);
    },
  });

  const [capText, setCapText] = useState<string | null>(null);
  const [capError, setCapError] = useState<string | null>(null);
  const budget = useMutation({
    mutationFn: setDailyBudget,
    onSuccess: (data) => {
      adopt(data);
      setCapText(null);
    },
  });

  const view = query.data ? toSettingsView(query.data) : null;
  return {
    view,
    isLoading: query.isPending,
    error: query.error?.message ?? null,
    isStale: query.isError && query.data !== undefined,
    retry: () => void query.refetch(),
    stop: {
      confirming,
      isPending: stop.isPending,
      error: stop.error?.message ?? null,
      /** Engaging asks first; releasing is one click. */
      ask: () => {
        stop.reset();
        setConfirming(true);
      },
      cancel: () => {
        setConfirming(false);
      },
      engage: () => {
        stop.mutate(true);
      },
      release: () => {
        stop.mutate(false);
      },
    },
    budget: {
      value: capText ?? view?.cap ?? "",
      dirty: capText !== null && capText !== view?.cap,
      fieldError: capError,
      isPending: budget.isPending,
      error: budget.error?.message ?? null,
      change: (text: string) => {
        setCapError(null);
        budget.reset();
        setCapText(text);
      },
      save: () => {
        const cap = parseCap(capText ?? "");
        if (cap === null) {
          setCapError("Enter an amount from 0.01 to 1,000,000, with at most two decimals.");
          return;
        }
        budget.mutate(cap);
      },
    },
  };
}

export type SettingsController = ReturnType<typeof useSettingsController>;
