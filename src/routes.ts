import { Router, type Request, type Response } from "express";
import { listOrders, listProducts, listUsers } from "./db";
import { findEventsAfter, findLastEventId } from "./events";
import { HttpError } from "./http-error";
import { changeStatus, createOrder, findOrder } from "./orders";
import { endStream, isFinalOrderEvent, openStream, writeEvent } from "./sse";
import { isFinalStatus } from "./status";
import type { StoredEvent } from "./types";

type IdParams = { id: string };

function parseId(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, `Identifiant invalide : ${raw}`);
  return id;
}

function parseLastEventId(request: Pick<Request, "header">): number | null {
  const header = request.header("Last-Event-ID");
  if (header === undefined) return null;
  const lastEventId = Number(header);
  return Number.isInteger(lastEventId) && lastEventId >= 0 ? lastEventId : null;
}

function replay(response: Response, events: StoredEvent[]): void {
  for (const event of events) writeEvent(response, event.name, event.payload, event.id);
}

export const apiRouter = Router();

apiRouter.get("/users", async (_request, response) => {
  response.json(await listUsers());
});

apiRouter.get("/products", async (_request, response) => {
  response.json(await listProducts());
});

apiRouter.get("/orders", async (_request, response) => {
  response.json(await listOrders());
});

apiRouter.get("/orders/:id", async (request: Request<IdParams>, response) => {
  response.json(await findOrder(parseId(request.params.id)));
});

apiRouter.post("/orders", async (request: Request<IdParams, unknown, unknown>, response) => {
  response.status(201).json(await createOrder(request.body));
});

apiRouter.patch("/orders/:id", async (request: Request<IdParams, unknown, unknown>, response) => {
  const body = request.body;
  const status = typeof body === "object" && body !== null ? (body as Record<string, unknown>).status : undefined;
  response.json(await changeStatus(parseId(request.params.id), status));
});

apiRouter.get("/events", async (request, response) => {
  const lastEventId = parseLastEventId(request);
  const missedEvents = lastEventId === null ? [] : await findEventsAfter(lastEventId, null);

  openStream(response, null);
  replay(response, missedEvents);
});

apiRouter.get("/orders/:id/events", async (request: Request<IdParams>, response) => {
  const orderId = parseId(request.params.id);
  const lastEventId = parseLastEventId(request);
  const [order, missedEvents, currentEventId] = await Promise.all([
    findOrder(orderId),
    lastEventId === null ? Promise.resolve([]) : findEventsAfter(lastEventId, orderId),
    findLastEventId(),
  ]);

  const alreadyFinished = isFinalStatus(order.status);
  if (alreadyFinished && lastEventId !== null && missedEvents.length === 0) {
    response.status(204).end();
    return;
  }

  const subscriber = openStream(response, orderId);
  if (lastEventId === null) writeEvent(response, "order-snapshot", order, currentEventId);
  replay(response, missedEvents);

  if (alreadyFinished || missedEvents.some(isFinalOrderEvent)) endStream(subscriber);
});
