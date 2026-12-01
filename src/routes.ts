import { Router, type Request } from "express";
import { listOrders, listProducts, listUsers } from "./db";
import { HttpError } from "./http-error";
import { changeStatus, createOrder, findOrder } from "./orders";
import { openStream, writeEvent } from "./sse";

type IdParams = { id: string };

function parseId(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, `Identifiant invalide : ${raw}`);
  return id;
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

apiRouter.get("/events", (_request, response) => {
  openStream(response, null);
});

apiRouter.get("/orders/:id/events", async (request: Request<IdParams>, response) => {
  const order = await findOrder(parseId(request.params.id));
  openStream(response, order.id);
  writeEvent(response, "order-snapshot", order);
});
