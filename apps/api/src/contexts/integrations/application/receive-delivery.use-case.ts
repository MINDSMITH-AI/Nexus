import { createHmac, timingSafeEqual } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import {
  TRANSACTION_RUNNER,
  type TransactionRunner,
} from "../../../shared/application/transaction-runner.js";
import { conflict, unauthenticated, validation } from "../../../shared/domain/errors.js";
import { RecordAuditUseCase } from "../../governance/application/record-audit.use-case.js";
import { INTEGRATION_REPOSITORY, WEBHOOK_SECRET, type IntegrationRepository } from "../domain/ports.js";

@Injectable()
export class ReceiveDeliveryUseCase {
  constructor(
    @Inject(WEBHOOK_SECRET) private readonly secret: string | null,
    @Inject(INTEGRATION_REPOSITORY) private readonly store: IntegrationRepository,
    @Inject(TRANSACTION_RUNNER) private readonly tx: TransactionRunner,
    @Inject(RecordAuditUseCase) private readonly audit: RecordAuditUseCase,
  ) {}

  /** The signature is checked over the raw bytes, before anything in them is read. */
  verify(rawBody: Buffer, signature: string): void {
    if (!this.secret) throw conflict("GitHub webhooks are not configured");
    const expected = Buffer.from(`sha256=${createHmac("sha256", this.secret).update(rawBody).digest("hex")}`);
    const given = Buffer.from(signature);
    if (given.length !== expected.length || !timingSafeEqual(given, expected))
      throw unauthenticated("UNAUTHENTICATED", "Bad webhook signature");
  }

  /** Call only after `verify`. Records the delivery once; a replay changes nothing. */
  async record(input: { deliveryId: string; event: string; installationId: number | null }): Promise<void> {
    if (!input.deliveryId || !input.event || input.deliveryId.length > 100 || input.event.length > 100)
      throw validation("A delivery needs its id and event headers");
    await this.tx.run(async () => {
      if (!(await this.store.insertDelivery(input))) return;
      const workspaceId =
        input.installationId === null ? null : await this.store.workspaceOfInstallation(input.installationId);
      if (!workspaceId) return;
      await this.audit.execute({
        workspaceId,
        actor: "system:github",
        action: "github.webhook.receive",
        resourceType: "github_delivery",
        resourceId: input.deliveryId,
        correlationId: input.deliveryId,
        metadata: { event: input.event },
      });
    });
  }
}
