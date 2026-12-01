import { listEvents, nextId, saveEvents } from "./db";
import { broadcast } from "./sse";
import type { Order, OrderEventName, Product, StoredEvent } from "./types";

async function record(buildEvent: (id: number, createdAt: string) => StoredEvent): Promise<void> {
  const events = await listEvents();
  const event = buildEvent(nextId(events), new Date().toISOString());
  await saveEvents([...events, event]);
  broadcast(event);
}

export function recordOrderEvent(name: OrderEventName, order: Order): Promise<void> {
  return record((id, createdAt) => ({ id, name, orderId: order.id, payload: { ...order }, createdAt }));
}

export function recordStockEvent(product: Product): Promise<void> {
  return record((id, createdAt) => ({ id, name: "stock-changed", orderId: null, payload: { ...product }, createdAt }));
}

export async function findEventsAfter(lastEventId: number, orderId: Order["id"] | null): Promise<StoredEvent[]> {
  const events = await listEvents();
  return events.filter((event) => event.id > lastEventId && (orderId === null || event.orderId === orderId));
}

export async function findLastEventId(): Promise<number> {
  const events = await listEvents();
  return events.at(-1)?.id ?? 0;
}

export async function findShippedAt(orderId: Order["id"]): Promise<string | undefined> {
  const events = await listEvents();
  const shippedEvent = events.find(
    (event) => event.orderId === orderId && event.name === "order-status-changed" && event.payload.status === "shipped",
  );
  return shippedEvent?.createdAt;
}
