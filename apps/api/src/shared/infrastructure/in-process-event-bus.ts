import type { DomainEvent, EventBus, EventHandler } from "../application/event-bus.js";

export class InProcessEventBus implements EventBus {
  private readonly handlers = new Map<string, EventHandler<DomainEvent>[]>();

  async publish(event: DomainEvent): Promise<void> {
    for (const handler of this.handlers.get(event.type) ?? []) await handler(event);
  }

  subscribe<E extends DomainEvent>(type: E["type"], handler: EventHandler<E>): void {
    this.handlers.set(type, [...(this.handlers.get(type) ?? []), handler as EventHandler<DomainEvent>]);
  }
}
