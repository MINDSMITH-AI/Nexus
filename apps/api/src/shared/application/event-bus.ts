export type DomainEvent = { readonly type: string };
export type EventHandler<E extends DomainEvent> = (event: E) => Promise<void> | void;

/** In-process publish/subscribe between contexts. Events are published after the change committed. */
export interface EventBus {
  publish(event: DomainEvent): Promise<void>;
  subscribe<E extends DomainEvent>(type: E["type"], handler: EventHandler<E>): void;
}

export const EVENT_BUS = Symbol("EVENT_BUS");
