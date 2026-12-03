import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG, type AuditLog } from "../domain/ports.js";

/** Input of a use case, not a domain type: other contexts call this one through its application API. */
export type RecordAuditInput = {
  readonly workspaceId: string;
  readonly actor: string;
  readonly action: string;
  readonly resourceType: string;
  readonly resourceId: string;
  readonly correlationId: string;
  readonly outcome?: "SUCCEEDED" | "DENIED" | "FAILED";
  readonly metadata?: Readonly<Record<string, unknown>>;
};

/** Appends one audit record. Call it inside the transaction of the change it describes. */
@Injectable()
export class RecordAuditUseCase {
  constructor(@Inject(AUDIT_LOG) private readonly log: AuditLog) {}

  execute(input: RecordAuditInput): Promise<void> {
    return this.log.record(input);
  }
}
