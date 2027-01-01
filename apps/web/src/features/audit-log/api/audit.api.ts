import { AuditList, type ListAuditQuery } from "@nexus/contracts";
import { getJson } from "@/shared/lib/http";

export const auditKeys = { list: (q: ListAuditQuery) => ["audit", q] as const };

export const fetchAudit = (q: ListAuditQuery, signal?: AbortSignal) =>
  getJson(`/v1/audit?${new URLSearchParams(q as Record<string, string>).toString()}`, AuditList, signal);
