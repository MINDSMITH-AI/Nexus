"use client";

import { AuditLogView } from "./components/AuditLogView";
import { useAuditLogController } from "./hooks/useAuditLogController";

export function AuditLogScreen() {
  return <AuditLogView {...useAuditLogController()} />;
}
