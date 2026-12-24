import { ProjectList } from "@nexus/contracts";
import { z } from "zod";
import { getJson, postJson } from "@/shared/lib/http";

export const shellKeys = { projects: ["shell", "projects"] as const };

export const fetchProjects = (signal?: AbortSignal) => getJson("/v1/projects", ProjectList, signal);

/** 204 with no body. */
export const signOut = () => postJson("/v1/auth/sign-out", undefined, z.null());
