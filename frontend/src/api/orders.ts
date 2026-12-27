import { apiPost } from "./client";
import type { Order, OrderCreate } from "./types";

const LAST_ORDER_KEY = "healthy-bites-last-order";

export function createOrder(payload: OrderCreate) {
  return apiPost<Order>("/api/orders", payload);
}

export function saveLastOrder(order: Order) {
  sessionStorage.setItem(LAST_ORDER_KEY, JSON.stringify(order));
}

export function readLastOrder(): Order | null {
  try {
    const raw = sessionStorage.getItem(LAST_ORDER_KEY);
    if (!raw) {
      return null;
    }
    return JSON.parse(raw) as Order;
  } catch {
    return null;
  }
}
