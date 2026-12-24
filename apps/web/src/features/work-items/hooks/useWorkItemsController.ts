"use client";

import type { RiskTier, Stage } from "@nexus/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { fetchProjects, shellKeys } from "@/features/shell/api/projects.api";
import { createWorkItem, fetchWorkItems, workItemKeys } from "../api/work-items.api";
import { stageFilters, toRow } from "../model/work-item-view";

/** Controller hook: the work-item list, its stage filter and the new-item form. */
export function useWorkItemsController() {
  const queryClient = useQueryClient();
  const list = useQuery({ queryKey: workItemKeys.list(), queryFn: ({ signal }) => fetchWorkItems(signal) });
  const projects = useQuery({ queryKey: shellKeys.projects, queryFn: ({ signal }) => fetchProjects(signal) });
  const activeProjects = projects.data?.items.filter((p) => p.archivedAt === null) ?? [];

  const [stage, setStage] = useState<Stage | null>(null);
  const [now] = useState(() => Date.now());

  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [projectId, setProjectId] = useState("");
  const [riskTier, setRiskTier] = useState<RiskTier>("R1");
  const [titleError, setTitleError] = useState<string | null>(null);
  const chosenProject = projectId || (activeProjects[0]?.id ?? "");

  const create = useMutation({
    mutationFn: createWorkItem,
    onSuccess: async () => {
      setFormOpen(false);
      setTitle("");
      setRiskTier("R1");
      await queryClient.invalidateQueries({ queryKey: workItemKeys.all });
    },
  });

  const items = list.data?.items ?? [];
  const shown = stage === null ? items : items.filter((i) => i.stage === stage);

  return {
    rows: shown.map((i) => toRow(i, now)),
    filters: stageFilters(items, stage),
    hasAny: items.length > 0,
    isLoading: list.isPending,
    error: list.error?.message ?? null,
    isStale: list.isError && list.data !== undefined,
    retry: () => void list.refetch(),
    pickStage: setStage,
    form: {
      open: formOpen,
      title,
      titleError,
      projectId: chosenProject,
      projects: activeProjects.map((p) => ({ id: p.id, name: p.name })),
      riskTier,
      isSubmitting: create.isPending,
      error: create.error?.message ?? null,
      toggle: () => {
        create.reset();
        setTitleError(null);
        setFormOpen((open) => !open);
      },
      setTitle: (value: string) => {
        setTitleError(null);
        setTitle(value);
      },
      setProjectId,
      setRiskTier,
      submit: () => {
        if (title.trim() === "") {
          setTitleError("Enter a title to create the work item.");
          return;
        }
        if (chosenProject === "") return;
        create.mutate({ projectId: chosenProject, title: title.trim(), riskTier });
      },
    },
  };
}

export type WorkItemsController = ReturnType<typeof useWorkItemsController>;
