import { z } from "zod";

export const HealthCheck = z.strictObject({
  name: z.string().min(1),
  status: z.enum(["up", "down"]),
});
export type HealthCheck = z.infer<typeof HealthCheck>;

/** GET /v1/health */
export const HealthResponse = z.strictObject({
  status: z.enum(["ok", "degraded"]),
  checks: z.array(HealthCheck),
});
export type HealthResponse = z.infer<typeof HealthResponse>;
