import { listOrders, listProducts, listUsers, nextId, saveOrders, saveProducts } from "./db";
import { HttpError } from "./http-error";
import type { Order, Product } from "./types";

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

export async function createOrder(body: unknown): Promise<Order> {
  const input = parseOrderInput(body);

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
  return order;
}
