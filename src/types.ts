export type User = {
  id: number;
  name: string;
  username: string;
  email: string;
};

export type Product = {
  id: number;
  name: string;
  stock: number;
};

export type Status = "preparing" | "shipped" | "delivered" | "cancelled";

export type Order = {
  id: number;
  userId: User["id"];
  productId: Product["id"];
  quantity: number;
  status: Status;
  createdAt: string;
};

export type OrderEventName = "order-created" | "order-status-changed" | "order-cancelled";

export type StockEventName = "stock-changed";

export type StoredEvent =
  | { id: number; name: OrderEventName; orderId: Order["id"]; payload: Order; createdAt: string }
  | { id: number; name: StockEventName; orderId: null; payload: Product; createdAt: string };
