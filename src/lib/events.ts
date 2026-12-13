/**
 * Realtime-ready event seam. Services publish event-shaped payloads here;
 * today this is a logged no-op. A future SSE/WebSocket gateway subscribes
 * without touching services or routes.
 */
export type DomainEvent = {
  type: string;
  entity: string;
  entityId: string;
  actorId?: string;
  occurredAt: string;
  clientMutationId?: string;
};

export function publish(event: Omit<DomainEvent, "occurredAt"> & { occurredAt?: string }): void {
  const full: DomainEvent = {
    ...event,
    occurredAt: event.occurredAt ?? new Date().toISOString(),
  };
  // Intentionally a no-op seam (see README "Simulation boundary").
  void full;
}
