import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { getProducts } from "../../api/catalog";
import type { Product, ProductType } from "../../api/types";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";
import { ProductCard } from "../../components/ProductCard";

const FILTERS: { label: string; value: "all" | ProductType }[] = [
  { label: "All", value: "all" },
  { label: "Single", value: "single" },
  { label: "Combos", value: "combo" },
];

export function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const typeParam = searchParams.get("type");
  const productId = searchParams.get("product");
  const selectedType: "all" | ProductType =
    typeParam === "single" || typeParam === "combo" ? typeParam : "all";

  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [debouncedQuery, setDebouncedQuery] = useState(query);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const handle = window.setTimeout(() => setDebouncedQuery(query.trim()), 250);
    return () => window.clearTimeout(handle);
  }, [query]);

  useEffect(() => {
    const next = new URLSearchParams(searchParams);
    if (debouncedQuery) {
      next.set("q", debouncedQuery);
    } else {
      next.delete("q");
    }
    if (next.toString() !== searchParams.toString()) {
      setSearchParams(next, { replace: true });
    }
  }, [debouncedQuery, searchParams, setSearchParams]);

  useEffect(() => {
    let cancelled = false;

    getProducts({
      type: selectedType === "all" ? undefined : selectedType,
      q: debouncedQuery || undefined,
    })
      .then((data) => {
        if (!cancelled) {
          setProducts(data);
          setError("");
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load products");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedType, debouncedQuery]);

  useEffect(() => {
    if (!productId || loading) {
      return;
    }
    const card = document.getElementById(`product-${productId}`);
    card?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [productId, loading, products]);

  function setFilter(value: "all" | ProductType) {
    const next = new URLSearchParams(searchParams);
    if (value === "all") {
      next.delete("type");
    } else {
      next.set("type", value);
    }
    setSearchParams(next);
  }

  return (
    <main className="page">
      <h1>All products</h1>

      <div className="shop-toolbar">
        <div className="filter-chips">
          {FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              className={filter.value === selectedType ? "chip chip-active" : "chip"}
              onClick={() => setFilter(filter.value)}
            >
              {filter.label}
            </button>
          ))}
        </div>
        <label className="search-field">
          <span className="sr-only">Search products</span>
          <input
            type="search"
            value={query}
            placeholder="Search almonds, seeds…"
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      </div>

      {loading ? <LoadingState label="Loading products…" /> : null}
      {error ? <ErrorState message={error} /> : null}

      {!loading && !error ? (
        products.length ? (
          <div className="product-grid">
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                highlighted={product.id === productId}
              />
            ))}
          </div>
        ) : (
          <div className="placeholder-card">
            <p>No products match that search.</p>
          </div>
        )
      ) : null}
    </main>
  );
}
