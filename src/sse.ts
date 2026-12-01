import type { Response } from "express";
import type { Order, OrderEventName, Product } from "./types";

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

  const subscriber: Subscriber = { response, orderId };
  subscribers.add(subscriber);
  response.on("close", () => subscribers.delete(subscriber));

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
