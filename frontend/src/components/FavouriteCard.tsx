import { Link } from "react-router-dom";
import { resolvePhotoUrl } from "../api/client";
import type { Product } from "../api/types";
import { useCart } from "../cart/useCart";
import { formatInr } from "../lib/format";
import { QtyControl } from "./QtyControl";

export function FavouriteCard({ product }: { product: Product }) {
  const { lines, addItem, setQuantity } = useCart();
  const quantity =
    lines.find((line) => line.productId === product.id && line.size === "100g")?.quantity ?? 0;

  return (
    <article className="favourite-card">
      <div className="favourite-photo">
        {product.photo_url ? (
          <img src={resolvePhotoUrl(product.photo_url)} alt={product.name} />
        ) : null}
      </div>
      <h3>{product.name}</h3>
      <div className="favourite-footer">
        <strong className="price-line">
          {formatInr(product.prices["100g"])} <span>/ 100 g</span>
        </strong>
        <QtyControl
          className="favourite-add"
          quantity={quantity}
          onAdd={() => addItem(product.id, "100g")}
          onIncrease={() => setQuantity(product.id, "100g", quantity + 1)}
          onDecrease={() => setQuantity(product.id, "100g", quantity - 1)}
        />
      </div>
      <Link className="btn btn-add favourite-choose" to={`/shop?product=${product.id}`}>
        Choose
      </Link>
    </article>
  );
}
