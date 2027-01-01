import { CurrentPrincipal, Project, ProjectList, type CreateProjectRequest } from "@nexus/contracts";
import { z } from "zod";
import { getJson, postJson } from "@/shared/lib/http";

export const shellKeys = {
  projects: ["shell", "projects"] as const,
  me: ["shell", "me"] as const,
};

export const fetchProjects = (signal?: AbortSignal) => getJson("/v1/projects", ProjectList, signal);

export const fetchMe = (signal?: AbortSignal) => getJson("/v1/auth/me", CurrentPrincipal, signal);

export const createProject = (body: CreateProjectRequest) => postJson("/v1/projects", body, Project);

/** 204 with no body. */
export const signOut = () => postJson("/v1/auth/sign-out", undefined, z.null());
