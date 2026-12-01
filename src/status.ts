import type { Status } from "./types";

const STATUSES: readonly Status[] = ["preparing", "shipped", "delivered", "cancelled"];

const NEXT_STATUS: Partial<Record<Status, Status>> = {
  preparing: "shipped",
  shipped: "delivered",
};

export function isStatus(value: unknown): value is Status {
  return STATUSES.includes(value as Status);
}

export function isNextStatus(current: Status, requested: Status): boolean {
  return NEXT_STATUS[current] === requested;
}

export function isFinalStatus(status: Status): boolean {
  return status === "delivered" || status === "cancelled";
}
