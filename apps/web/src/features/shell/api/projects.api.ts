import { ProjectList } from "@nexus/contracts";
import { getJson } from "@/shared/lib/http";

export const shellKeys = { projects: ["shell", "projects"] as const };

export const fetchProjects = (signal?: AbortSignal) => getJson("/v1/projects", ProjectList, signal);
