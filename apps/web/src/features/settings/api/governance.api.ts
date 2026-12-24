import { GovernanceStatus } from "@nexus/contracts";
import { getJson, putJson } from "@/shared/lib/http";

export const governanceKeys = { status: ["governance", "status"] as const };

export const fetchGovernance = (signal?: AbortSignal) => getJson("/v1/governance", GovernanceStatus, signal);
export const setEmergencyStop = (engaged: boolean) =>
  putJson("/v1/governance/emergency-stop", { engaged }, GovernanceStatus);
export const setDailyBudget = (dailyCapUsd: number) =>
  putJson("/v1/governance/budget", { dailyCapUsd }, GovernanceStatus);
