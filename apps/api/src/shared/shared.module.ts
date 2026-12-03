import { Global, Module } from "@nestjs/common";
import { EVENT_BUS } from "./application/event-bus.js";
import { PRINCIPAL_RESOLVER } from "./application/principal-resolver.js";
import { loadEnv } from "./config/env.js";
import { CLOCK } from "./domain/clock.js";
import { InProcessEventBus } from "./infrastructure/in-process-event-bus.js";
import { DenyAllResolver, DevHeaderResolver } from "./infrastructure/principal-resolvers.js";
import { SystemClock } from "./infrastructure/system-clock.js";

@Global()
@Module({
  providers: [
    { provide: CLOCK, useClass: SystemClock },
    { provide: EVENT_BUS, useClass: InProcessEventBus },
    {
      provide: PRINCIPAL_RESOLVER,
      // Fail closed in production until the identity context supplies a real resolver.
      useFactory: () =>
        loadEnv().NODE_ENV === "production" ? new DenyAllResolver() : new DevHeaderResolver(),
    },
  ],
  exports: [CLOCK, EVENT_BUS, PRINCIPAL_RESOLVER],
})
export class SharedModule {}
