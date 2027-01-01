"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchProjects, shellKeys } from "@/features/shell/api/projects.api";
import { bindRepository, fetchRepositories, repositoryKeys } from "../api/repositories.api";

/** Controller hook: the repositories of the linked GitHub installation and which project each serves. */
export function useRepositoriesController() {
  const queryClient = useQueryClient();
  const list = useQuery({
    queryKey: repositoryKeys.list,
    queryFn: ({ signal }) => fetchRepositories(signal),
  });
  const projects = useQuery({ queryKey: shellKeys.projects, queryFn: ({ signal }) => fetchProjects(signal) });
  const bind = useMutation({
    mutationFn: bindRepository,
    onSuccess: (data) => {
      queryClient.setQueryData(repositoryKeys.list, data);
    },
  });

  return {
    account: list.data?.account ?? null,
    rows: list.data?.items ?? [],
    projects: (projects.data?.items ?? [])
      .filter((p) => p.archivedAt === null)
      .map((p) => ({ id: p.id, name: p.name })),
    bind: (repositoryId: number, projectId: string) => {
      bind.mutate({ repositoryId, projectId });
    },
    isBinding: bind.isPending,
    bindError: bind.error?.message ?? null,
    isLoading: list.isPending,
    error: list.error?.message ?? null,
    isStale: list.isError && list.data !== undefined,
    retry: () => void list.refetch(),
  };
}

export type RepositoriesController = ReturnType<typeof useRepositoriesController>;
