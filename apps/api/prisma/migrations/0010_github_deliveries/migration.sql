-- Delivery ids of verified GitHub webhooks, so a replay does nothing. No payload is stored.
-- To undo: DROP TABLE "github_deliveries";

CREATE TABLE "github_deliveries" (
    "delivery_id" TEXT NOT NULL,
    "event" TEXT NOT NULL,
    "installation_id" BIGINT,
    "received_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "github_deliveries_pkey" PRIMARY KEY ("delivery_id")
);
