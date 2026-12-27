import type { PackSize } from "../api/types";
import type { CartLine } from "./context";

const STORAGE_KEY = "healthy-bites-cart";
const PACK_SIZES: PackSize[] = ["100g", "250g", "500g", "1kg"];

function isPackSize(value: unknown): value is PackSize {
  return typeof value === "string" && PACK_SIZES.includes(value as PackSize);
}

function isCartLine(value: unknown): value is CartLine {
  if (!value || typeof value !== "object") {
    return false;
  }
  const line = value as Partial<CartLine>;
  return (
    typeof line.productId === "string" &&
    line.productId.length > 0 &&
    isPackSize(line.size) &&
    typeof line.quantity === "number" &&
    Number.isInteger(line.quantity) &&
    line.quantity > 0
  );
}

export function readCart(): CartLine[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(isCartLine);
  } catch {
    return [];
  }
}

export function writeCart(lines: CartLine[]) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
}
