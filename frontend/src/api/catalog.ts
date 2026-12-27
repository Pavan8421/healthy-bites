import { apiGet } from "./client";
import type { Product, ProductType } from "./types";

export function getProducts(params?: { type?: ProductType; q?: string }) {
  const search = new URLSearchParams();
  if (params?.type) {
    search.set("type", params.type);
  }
  if (params?.q) {
    search.set("q", params.q);
  }
  const query = search.toString();
  return apiGet<Product[]>(`/api/products${query ? `?${query}` : ""}`);
}

export function getFavourites() {
  return apiGet<Product[]>("/api/favourites");
}
