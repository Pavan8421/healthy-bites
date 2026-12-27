import { createContext } from "react";
import type { PackSize, Product } from "../api/types";

export type CartLine = {
  productId: string;
  size: PackSize;
  quantity: number;
};

export type CartContextValue = {
  lines: CartLine[];
  count: number;
  addItem: (productId: string, size: PackSize) => void;
  setQuantity: (productId: string, size: PackSize, quantity: number) => void;
  keepPublicProducts: (products: Product[]) => void;
  clearCart: () => void;
};

export const CartContext = createContext<CartContextValue | null>(null);
