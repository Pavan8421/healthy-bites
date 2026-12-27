import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { getProducts } from "../api/catalog";
import type { PackSize, Product } from "../api/types";
import { CartContext, type CartContextValue, type CartLine } from "./context";
import { readCart, writeCart } from "./storage";

function sameLine(line: CartLine, productId: string, size: PackSize) {
  return line.productId === productId && line.size === size;
}

function publicLines(lines: CartLine[], products: Product[]) {
  const byId = new Map(products.map((product) => [product.id, product]));
  return lines.filter((line) => {
    const product = byId.get(line.productId);
    return Boolean(product && typeof product.prices[line.size] === "number");
  });
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(() => readCart());

  useEffect(() => {
    writeCart(lines);
  }, [lines]);

  const keepPublicProducts = useCallback((products: Product[]) => {
    setLines((current) => publicLines(current, products));
  }, []);

  useEffect(() => {
    let cancelled = false;

    getProducts()
      .then((products) => {
        if (!cancelled) {
          keepPublicProducts(products);
        }
      })
      .catch(() => {
        // Keep the stored cart if the catalog cannot be refreshed yet.
      });

    return () => {
      cancelled = true;
    };
  }, [keepPublicProducts]);

  const addItem = useCallback((productId: string, size: PackSize) => {
    setLines((current) => {
      const existing = current.find((line) => sameLine(line, productId, size));
      if (!existing) {
        return [...current, { productId, size, quantity: 1 }];
      }
      return current.map((line) =>
        sameLine(line, productId, size)
          ? { ...line, quantity: line.quantity + 1 }
          : line,
      );
    });
  }, []);

  const setQuantity = useCallback(
    (productId: string, size: PackSize, quantity: number) => {
      setLines((current) => {
        if (quantity <= 0) {
          return current.filter((line) => !sameLine(line, productId, size));
        }
        return current.map((line) =>
          sameLine(line, productId, size) ? { ...line, quantity } : line,
        );
      });
    },
    [],
  );

  const clearCart = useCallback(() => {
    setLines([]);
  }, []);

  const value = useMemo<CartContextValue>(() => {
    const count = lines.reduce((total, line) => total + line.quantity, 0);
    return {
      lines,
      count,
      addItem,
      setQuantity,
      keepPublicProducts,
      clearCart,
    };
  }, [lines, addItem, setQuantity, keepPublicProducts, clearCart]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
