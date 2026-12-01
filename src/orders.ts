import { listOrders, listProducts, listUsers, nextId, runExclusive, saveOrders, saveProducts } from "./db";
import { findShippedAt, recordOrderEvent, recordStockEvent } from "./events";
import { HttpError } from "./http-error";
import { isNextStatus, isStatus } from "./status";
import type { Order, Product, Status } from "./types";

const DELIVERY_DELAY_MS = 20_000;

type OrderInput = Pick<Order, "userId" | "productId" | "quantity">;

function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

function parseOrderInput(body: unknown): OrderInput {
  if (typeof body !== "object" || body === null) {
    throw new HttpError(400, "Le corps doit contenir userId, productId et quantity");
  }
  const { userId, productId, quantity } = body as Record<string, unknown>;
  if (!isPositiveInteger(userId)) throw new HttpError(400, "userId doit être un entier positif");
  if (!isPositiveInteger(productId)) throw new HttpError(400, "productId doit être un entier positif");
  if (!isPositiveInteger(quantity)) throw new HttpError(400, "quantity doit être un entier positif");
  return { userId, productId, quantity };
}

function findProduct(products: Product[], productId: Product["id"]): Product {
  const product = products.find((candidate) => candidate.id === productId);
  if (!product) throw new HttpError(404, `Produit ${productId} introuvable`);
  return product;
}

export async function findOrder(orderId: Order["id"]): Promise<Order> {
  const orders = await listOrders();
  const order = orders.find((candidate) => candidate.id === orderId);
  if (!order) throw new HttpError(404, `Commande ${orderId} introuvable`);
  return order;
}

export function createOrder(body: unknown): Promise<Order> {
  const input = parseOrderInput(body);

  return runExclusive(async () => {
    const [users, products, orders] = await Promise.all([listUsers(), listProducts(), listOrders()]);
    if (!users.some((user) => user.id === input.userId)) {
      throw new HttpError(404, `Utilisateur ${input.userId} introuvable`);
    }
    const product = findProduct(products, input.productId);
    if (product.stock < input.quantity) {
      throw new HttpError(409, `Stock insuffisant pour ${product.name} : ${product.stock} disponible(s)`);
    }

    product.stock -= input.quantity;
    const order: Order = { id: nextId(orders), ...input, status: "preparing", createdAt: new Date().toISOString() };
    await saveProducts(products);
    await saveOrders([...orders, order]);

    await recordOrderEvent("order-created", order);
    await recordStockEvent(product);
    return order;
  });
}

async function cancel(order: Order, orders: Order[]): Promise<Order> {
  if (order.status !== "preparing") {
    throw new HttpError(409, `Une commande au statut ${order.status} ne peut plus être annulée`);
  }
  const products = await listProducts();
  const product = findProduct(products, order.productId);

  product.stock += order.quantity;
  order.status = "cancelled";
  await saveProducts(products);
  await saveOrders(orders);

  await recordOrderEvent("order-cancelled", order);
  await recordStockEvent(product);
  return order;
}

async function advance(order: Order, orders: Order[], requested: Status): Promise<Order> {
  if (!isNextStatus(order.status, requested)) {
    throw new HttpError(409, `Passage de ${order.status} à ${requested} interdit`);
  }
  order.status = requested;
  await saveOrders(orders);
  await recordOrderEvent("order-status-changed", order);

  if (requested === "shipped") scheduleDelivery(order.id, DELIVERY_DELAY_MS);
  return order;
}

export function changeStatus(orderId: Order["id"], requested: unknown): Promise<Order> {
  if (!isStatus(requested)) {
    throw new HttpError(400, "status doit valoir preparing, shipped, delivered ou cancelled");
  }

  return runExclusive(async () => {
    const orders = await listOrders();
    const order = orders.find((candidate) => candidate.id === orderId);
    if (!order) throw new HttpError(404, `Commande ${orderId} introuvable`);

    return requested === "cancelled" ? cancel(order, orders) : advance(order, orders, requested);
  });
}

function deliverIfStillShipped(orderId: Order["id"]): Promise<void> {
  return runExclusive(async () => {
    const orders = await listOrders();
    const order = orders.find((candidate) => candidate.id === orderId);
    if (order?.status !== "shipped") return;
    await advance(order, orders, "delivered");
  });
}

function scheduleDelivery(orderId: Order["id"], delayMs: number): void {
  setTimeout(() => {
    deliverIfStillShipped(orderId).catch((error: unknown) => console.error(`Livraison ${orderId} échouée`, error));
  }, delayMs);
}

export async function resumeDeliveries(): Promise<void> {
  const orders = await listOrders();
  for (const order of orders.filter((candidate) => candidate.status === "shipped")) {
    const shippedAt = await findShippedAt(order.id);
    const elapsedMs = shippedAt ? Date.now() - new Date(shippedAt).getTime() : DELIVERY_DELAY_MS;
    scheduleDelivery(order.id, Math.max(0, DELIVERY_DELAY_MS - elapsedMs));
  }
}
