import { mkdirSync } from "node:fs";
import path from "node:path";
import { Config, JsonDB } from "node-json-db";
import type { Order, Product, StoredEvent, User } from "./types";

const DATA_DIR = process.env.DATA_DIR ?? path.join(process.cwd(), "data");
mkdirSync(DATA_DIR, { recursive: true });

const db = new JsonDB(new Config(path.join(DATA_DIR, "shop.json"), true, true, "/"));

const SEED_USERS: User[] = [
  { id: 1, name: "Alice Martin", username: "alice", email: "alice@example.com" },
  { id: 2, name: "Bruno Petit", username: "bruno", email: "bruno@example.com" },
];

const SEED_PRODUCTS: Product[] = [
  { id: 1, name: "Clavier mécanique", stock: 5 },
  { id: 2, name: "Souris sans fil", stock: 10 },
  { id: 3, name: "Écran 27 pouces", stock: 3 },
];

export async function seedIfEmpty(): Promise<void> {
  if (!(await db.exists("/users"))) await db.push("/users", SEED_USERS);
  if (!(await db.exists("/products"))) await db.push("/products", SEED_PRODUCTS);
  if (!(await db.exists("/orders"))) await db.push("/orders", []);
  if (!(await db.exists("/events"))) await db.push("/events", []);
}

export const listUsers = (): Promise<User[]> => db.getObject<User[]>("/users");
export const listProducts = (): Promise<Product[]> => db.getObject<Product[]>("/products");
export const listOrders = (): Promise<Order[]> => db.getObject<Order[]>("/orders");
export const listEvents = (): Promise<StoredEvent[]> => db.getObject<StoredEvent[]>("/events");

export const saveProducts = (products: Product[]): Promise<void> => db.push("/products", products);
export const saveOrders = (orders: Order[]): Promise<void> => db.push("/orders", orders);
export const saveEvents = (events: StoredEvent[]): Promise<void> => db.push("/events", events);

export function nextId(items: { id: number }[]): number {
  return items.reduce((maxId, item) => Math.max(maxId, item.id), 0) + 1;
}

let pendingWrite: Promise<unknown> = Promise.resolve();

export function runExclusive<T>(task: () => Promise<T>): Promise<T> {
  const result = pendingWrite.then(task);
  pendingWrite = result.catch(() => undefined);
  return result;
}
