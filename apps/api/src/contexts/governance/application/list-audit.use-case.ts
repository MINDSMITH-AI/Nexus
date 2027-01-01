import { Inject, Injectable } from "@nestjs/common";
import { authorize, type CallContext } from "../../../shared/domain/principal.js";
import type { AuditFilter, StoredAuditEntry } from "../domain/audit.js";
import { AUDIT_LOG, type AuditLog } from "../domain/ports.js";

// shortcut: newest 200 only, add a cursor when someone needs to read further back
const LIMIT = 200;

@Injectable()
export class ListAuditUseCase {
  constructor(@Inject(AUDIT_LOG) private readonly log: AuditLog) {}

  execute(ctx: CallContext, filter: AuditFilter): Promise<StoredAuditEntry[]> {
    authorize(ctx.principal, "audit.read");
    return this.log.list(ctx.principal.workspaceId, filter, LIMIT);
  }
}
