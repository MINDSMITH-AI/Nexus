import { RepositoryList } from "@nexus/contracts";
import { getJson, putJson } from "@/shared/lib/http";

export const repositoryKeys = { list: ["repositories"] as const };

export const fetchRepositories = (signal?: AbortSignal) =>
  getJson("/v1/repositories", RepositoryList, signal);
export const bindRepository = ({ projectId, repositoryId }: { projectId: string; repositoryId: number }) =>
  putJson(`/v1/projects/${encodeURIComponent(projectId)}/repository`, { repositoryId }, RepositoryList);
