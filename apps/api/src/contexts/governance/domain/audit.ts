export type AuditOutcome = "SUCCEEDED" | "DENIED" | "FAILED";

/** Who did what to which resource and what came of it. Callers pass ids and enums only, never secrets. */
export type AuditEntry = {
  readonly workspaceId: string;
  readonly actor: string;
  readonly action: string;
  readonly resourceType: string;
  readonly resourceId: string;
  readonly correlationId: string;
  readonly outcome?: AuditOutcome;
  readonly metadata?: Readonly<Record<string, unknown>>;
};
