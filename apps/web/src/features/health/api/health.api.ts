import { HealthResponse } from "@nexus/contracts";
import { getJson } from "@/shared/lib/http";

export const healthKeys = { all: ["health"] as const };

export const fetchHealth = (signal?: AbortSignal) => getJson("/v1/health", HealthResponse, signal);
