import { Global, Module } from "@nestjs/common";
import { EVENT_BUS } from "./application/event-bus.js";
import { CLOCK } from "./domain/clock.js";
import { InProcessEventBus } from "./infrastructure/in-process-event-bus.js";
import { SystemClock } from "./infrastructure/system-clock.js";

/** PRINCIPAL_RESOLVER is provided by the identity context (sessions). */
@Global()
@Module({
  providers: [
    { provide: CLOCK, useClass: SystemClock },
    { provide: EVENT_BUS, useClass: InProcessEventBus },
  ],
  exports: [CLOCK, EVENT_BUS],
})
export class SharedModule {}
