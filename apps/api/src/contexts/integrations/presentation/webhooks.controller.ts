import { Controller, Headers, HttpCode, Inject, Post, Req, type RawBodyRequest } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import { z } from "zod";
import { validation } from "../../../shared/domain/errors.js";
import { ReceiveDeliveryUseCase } from "../application/receive-delivery.use-case.js";

// GitHub owns this shape: read only the installation id and drop the rest (AGENTS.md 2).
const Payload = z.object({ installation: z.object({ id: z.number().int().positive() }).optional() });

/** Unauthenticated by design: the HMAC signature is the authentication. */
@Controller("v1/webhooks")
export class WebhooksController {
  constructor(@Inject(ReceiveDeliveryUseCase) private readonly receive: ReceiveDeliveryUseCase) {}

  @Post("github")
  @HttpCode(202)
  async github(
    @Req() req: RawBodyRequest<FastifyRequest>,
    @Headers("x-hub-signature-256") signature = "",
    @Headers("x-github-delivery") deliveryId = "",
    @Headers("x-github-event") event = "",
  ): Promise<{ received: true }> {
    this.receive.verify(req.rawBody ?? Buffer.alloc(0), signature);
    const payload = Payload.safeParse(req.body);
    if (!payload.success) throw validation("Unexpected webhook payload");
    await this.receive.record({
      deliveryId,
      event,
      installationId: payload.data.installation?.id ?? null,
    });
    return { received: true };
  }
}
