import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { deleteAdminProduct, getAdminProducts } from "../../api/admin";
import { resolvePhotoUrl } from "../../api/client";
import type { AdminProduct } from "../../api/types";
import { DeleteIcon, EditIcon } from "../../components/AdminActionIcons";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";
import { formatInr } from "../../lib/format";

export function ProductsPage() {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pendingDelete, setPendingDelete] = useState<AdminProduct | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    getAdminProducts()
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
  }, []);

  async function confirmDelete() {
    if (!pendingDelete) {
      return;
    }
    setDeleting(true);
    setError("");
    try {
      await deleteAdminProduct(pendingDelete.id);
      setProducts((current) => current.filter((product) => product.id !== pendingDelete.id));
      setPendingDelete(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not delete the product");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <div className="admin-head">
        <h1>Products</h1>
        <Link className="btn btn-green" to="/admin/products/new">
          + Add product
        </Link>
      </div>

      {loading ? <LoadingState label="Loading products…" /> : null}
      {error ? <ErrorState message={error} /> : null}

      {!loading ? (
        <>
          <span className="admin-muted">{products.length} products</span>
          <div className="admin-product-list">
            {products.map((product) => (
              <div className="admin-product-row" key={product.id}>
                {product.photo_url ? (
                  <img src={resolvePhotoUrl(product.photo_url)} alt="" />
                ) : (
                  <div className="admin-product-photo" />
                )}
                <div className="admin-product-copy">
                  <div>{product.name}</div>
                  <span>
                    {product.type === "combo" ? "Combo" : "Single"} · {formatInr(product.prices["100g"])}{" "}
                    / 100 g
                  </span>
                </div>
                <div className="admin-row-actions">
                  <Link
                    className="btn btn-cream btn-icon"
                    to={`/admin/products/${product.id}`}
                    aria-label={`Edit ${product.name}`}
                    title="Edit"
                  >
                    <EditIcon />
                  </Link>
                  <button
                    type="button"
                    className="btn btn-danger-soft btn-icon"
                    aria-label={`Delete ${product.name}`}
                    title="Delete"
                    onClick={() => setPendingDelete(product)}
                  >
                    <DeleteIcon />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      ) : null}

      {pendingDelete ? (
        <div className="admin-delete-bar" role="alertdialog" aria-label="Delete product">
          <span>
            <strong>Delete {pendingDelete.name}?</strong>
            <br />
            This cannot be undone.
          </span>
          <button
            type="button"
            className="btn btn-keep"
            onClick={() => setPendingDelete(null)}
            disabled={deleting}
          >
            Keep it
          </button>
          <button type="button" className="btn btn-danger" onClick={confirmDelete} disabled={deleting}>
            Delete
          </button>
        </div>
      ) : null}
    </>
  );
}
