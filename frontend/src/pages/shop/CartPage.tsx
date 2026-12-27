import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getProducts } from "../../api/catalog";
import { resolvePhotoUrl } from "../../api/client";
import type { Product } from "../../api/types";
import { useCart } from "../../cart/useCart";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";
import { formatInr, sizeLabel } from "../../lib/format";

export function CartPage() {
  const { lines, setQuantity, keepPublicProducts } = useCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    getProducts()
      .then((data) => {
        if (cancelled) {
          return;
        }
        setProducts(data);
        keepPublicProducts(data);
        setError("");
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load the cart");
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
  }, [keepPublicProducts]);

  const productsById = new Map(products.map((product) => [product.id, product]));
  const rows = lines.flatMap((line) => {
    const product = productsById.get(line.productId);
    if (!product) {
      return [];
    }
    const unitPrice = product.prices[line.size];
    return [
      {
        line,
        product,
        unitPrice,
        lineTotal: unitPrice * line.quantity,
      },
    ];
  });
  const subtotal = rows.reduce((total, row) => total + row.lineTotal, 0);

  return (
    <main className="page">
      <h1>Your cart</h1>

      {loading ? <LoadingState label="Loading your cart…" /> : null}
      {error ? <ErrorState message={error} /> : null}

      {!loading && !error ? (
        <div className="cart-layout">
          <div className="cart-lines">
            {rows.map(({ line, product, unitPrice, lineTotal }) => (
              <article className="cart-line" key={`${line.productId}-${line.size}`}>
                {product.photo_url ? (
                  <img src={resolvePhotoUrl(product.photo_url)} alt="" />
                ) : (
                  <div className="cart-line-photo" />
                )}
                <div className="cart-line-copy">
                  <div className="cart-line-name">{product.name}</div>
                  <div className="cart-line-meta">
                    {sizeLabel(line.size)} · {formatInr(unitPrice)} each
                  </div>
                </div>
                <div className="cart-stepper">
                  <button
                    type="button"
                    aria-label="Remove one"
                    onClick={() =>
                      setQuantity(line.productId, line.size, line.quantity - 1)
                    }
                  >
                    −
                  </button>
                  <span>{line.quantity}</span>
                  <button
                    type="button"
                    aria-label="Add one"
                    onClick={() =>
                      setQuantity(line.productId, line.size, line.quantity + 1)
                    }
                  >
                    +
                  </button>
                </div>
                <div className="cart-line-total">{formatInr(lineTotal)}</div>
              </article>
            ))}

            {rows.length === 0 ? <p>Your cart is empty.</p> : null}

            <Link className="cart-more" to="/shop">
              ← Add more items
            </Link>
          </div>

          <aside className="cart-summary">
            <h2>Order summary</h2>
            <div className="cart-summary-row">
              <span>Subtotal</span>
              <span>{formatInr(subtotal)}</span>
            </div>
            <div className="cart-summary-row">
              <span>Delivery</span>
              <span className="cart-delivery">Free</span>
            </div>
            <div className="cart-summary-total">
              <span>Total</span>
              <span>{formatInr(subtotal)}</span>
            </div>
            <Link className="btn btn-green" to="/checkout">
              Place order
            </Link>
          </aside>
        </div>
      ) : null}
    </main>
  );
}
