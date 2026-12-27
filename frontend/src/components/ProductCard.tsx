import { useState } from "react";
import { resolvePhotoUrl } from "../api/client";
import { PACK_SIZES, type PackSize, type Product } from "../api/types";
import { useCart } from "../cart/useCart";
import { formatInr } from "../lib/format";
import { QtyControl } from "./QtyControl";

type ProductCardProps = {
  product: Product;
  highlighted?: boolean;
};

export function ProductCard({ product, highlighted = false }: ProductCardProps) {
  const { lines, addItem, setQuantity } = useCart();
  const [size, setSize] = useState<PackSize>("100g");
  const price = product.prices[size];
  const quantity =
    lines.find((line) => line.productId === product.id && line.size === size)?.quantity ?? 0;

  return (
    <article
      className={highlighted ? "product-card product-card-target" : "product-card"}
      id={`product-${product.id}`}
    >
      <div className="product-photo-wrap">
        {product.photo_url ? (
          <img
            className="product-photo"
            src={resolvePhotoUrl(product.photo_url)}
            alt={product.name}
          />
        ) : (
          <div className="product-photo" />
        )}
      </div>
      <h2>{product.name}</h2>
      <p className="product-note">{product.short_description}</p>
      <div className="size-chips" role="group" aria-label={`${product.name} pack size`}>
        {PACK_SIZES.map((pack) => (
          <button
            key={pack.value}
            type="button"
            className={pack.value === size ? "size-chip size-chip-active" : "size-chip"}
            onClick={() => setSize(pack.value)}
          >
            {pack.label}
          </button>
        ))}
      </div>
      <div className="product-footer">
        <strong className="product-price">{formatInr(price)}</strong>
        <QtyControl
          quantity={quantity}
          onAdd={() => addItem(product.id, size)}
          onIncrease={() => setQuantity(product.id, size, quantity + 1)}
          onDecrease={() => setQuantity(product.id, size, quantity - 1)}
        />
      </div>
    </article>
  );
}
