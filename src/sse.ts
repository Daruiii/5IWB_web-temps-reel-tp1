import type { Response } from "express";
import { isFinalStatus } from "./status";
import type { Order, StoredEvent } from "./types";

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

export function writeEvent(response: Response, name: string, data: unknown, id?: number): void {
  const idLine = id === undefined ? "" : `id: ${id}\n`;
  response.write(`${idLine}event: ${name}\ndata: ${JSON.stringify(data)}\n\n`);
}

export function endStream(subscriber: Subscriber): void {
  writeEvent(subscriber.response, "end", { orderId: subscriber.orderId });
  subscriber.response.end();
}

export function isFinalOrderEvent(event: StoredEvent): boolean {
  return event.orderId !== null && isFinalStatus(event.payload.status);
}

export function broadcast(event: StoredEvent): void {
  for (const subscriber of subscribers) {
    if (subscriber.orderId !== null && subscriber.orderId !== event.orderId) continue;

    writeEvent(subscriber.response, event.name, event.payload, event.id);

    if (subscriber.orderId !== null && isFinalOrderEvent(event)) endStream(subscriber);
  }
}
