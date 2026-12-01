import type { Response } from "express";
import type { Order, OrderEventName, Product } from "./types";

const RETRY_DELAY_MS = 5_000;
const HEARTBEAT_INTERVAL_MS = 15_000;

export type Subscriber = {
  response: Response;
  orderId: Order["id"] | null;
};

const subscribers = new Set<Subscriber>();

export function openStream(response: Response, orderId: Order["id"] | null): Subscriber {
  response.status(200).set({
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  response.flushHeaders();
  response.write(`retry: ${RETRY_DELAY_MS}\n\n`);

  const subscriber: Subscriber = { response, orderId };
  subscribers.add(subscriber);

  const heartbeat = setInterval(() => response.write(": ping\n\n"), HEARTBEAT_INTERVAL_MS);
  response.on("close", () => {
    clearInterval(heartbeat);
    subscribers.delete(subscriber);
  });

  return subscriber;
}

export function writeEvent(response: Response, name: string, data: unknown): void {
  response.write(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`);
}

function broadcast(name: string, orderId: Order["id"] | null, data: Order | Product): void {
  for (const subscriber of subscribers) {
    if (subscriber.orderId !== null && subscriber.orderId !== orderId) continue;

    writeEvent(subscriber.response, name, data);
  }
}

export function broadcastOrder(name: OrderEventName, order: Order): void {
  broadcast(name, order.id, order);
}

export function broadcastStock(product: Product): void {
  broadcast("stock-changed", null, product);
}
