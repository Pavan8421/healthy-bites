import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  createAdminProduct,
  getAdminProduct,
  updateAdminProduct,
} from "../../api/admin";
import { resolvePhotoUrl } from "../../api/client";
import { PACK_SIZES, type PackSize, type ProductType } from "../../api/types";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";

type PriceFields = Record<PackSize, string>;

const EMPTY_PRICES: PriceFields = {
  "100g": "",
  "250g": "",
  "500g": "",
  "1kg": "",
};

function parsePrices(prices: PriceFields) {
  const parsed = {} as Record<PackSize, number>;
  for (const pack of PACK_SIZES) {
    const value = Number(prices[pack.value]);
    if (!Number.isInteger(value) || value <= 0) {
      return null;
    }
    parsed[pack.value] = value;
  }
  return parsed;
}

export function ProductFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isNew = !id;
  const [name, setName] = useState("");
  const [type, setType] = useState<ProductType>("single");
  const [description, setDescription] = useState("");
  const [prices, setPrices] = useState<PriceFields>(EMPTY_PRICES);
  const [visible, setVisible] = useState(true);
  const [photoUrl, setPhotoUrl] = useState("");
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    if (!id) {
      return;
    }
    let cancelled = false;

    getAdminProduct(id)
      .then((product) => {
        if (cancelled) {
          return;
        }
        setName(product.name);
        setType(product.type);
        setDescription(product.short_description);
        setPrices({
          "100g": String(product.prices["100g"]),
          "250g": String(product.prices["250g"]),
          "500g": String(product.prices["500g"]),
          "1kg": String(product.prices["1kg"]),
        });
        setVisible(product.is_visible);
        setPhotoUrl(product.photo_url ?? "");
        setLoadError("");
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : "Could not load the product");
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
  }, [id]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim() || !description.trim()) {
      setError("Enter a product name and short description.");
      return;
    }
    const parsedPrices = parsePrices(prices);
    if (!parsedPrices) {
      setError("Enter a whole-rupee price greater than 0 for every pack.");
      return;
    }

    setSaving(true);
    setError("");
    const payload = {
      name: name.trim(),
      type,
      short_description: description.trim(),
      photo_url: photoUrl.trim() || null,
      is_visible: visible,
      prices: parsedPrices,
    };

    try {
      if (isNew) {
        await createAdminProduct(payload);
      } else if (id) {
        await updateAdminProduct(id, payload);
      }
      navigate("/admin/products");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not save the product");
    } finally {
      setSaving(false);
    }
  }

  const preview = photoUrl.trim() ? resolvePhotoUrl(photoUrl.trim()) : "";

  return (
    <>
      <div className="admin-head">
        <h1>{isNew ? "Add product" : "Edit product"}</h1>
      </div>

      {loading ? <LoadingState label="Loading product…" /> : null}
      {loadError ? <ErrorState message={loadError} /> : null}

      {!loading && !loadError ? (
        <form className="admin-split" onSubmit={handleSubmit}>
          <div className="admin-product-form">
            <div className="field">
              <label htmlFor="product-name">Product name</label>
              <input
                id="product-name"
                type="text"
                maxLength={120}
                placeholder={isNew ? "e.g. Cashews" : "Name"}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="product-type">Type</label>
              <select
                id="product-type"
                value={type}
                onChange={(event) => setType(event.target.value as ProductType)}
              >
                <option value="single">Single</option>
                <option value="combo">Combo</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="product-description">Short description</label>
              <textarea
                id="product-description"
                rows={2}
                maxLength={240}
                placeholder="Shown on the product card"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </div>
            <div className="admin-price-grid">
              {PACK_SIZES.map((pack) => (
                <div className="field" key={pack.value}>
                  <label htmlFor={`price-${pack.value}`}>{pack.label} price (₹)</label>
                  <input
                    id={`price-${pack.value}`}
                    type="number"
                    min={1}
                    step={1}
                    placeholder="0"
                    value={prices[pack.value]}
                    onChange={(event) =>
                      setPrices((current) => ({
                        ...current,
                        [pack.value]: event.target.value,
                      }))
                    }
                  />
                </div>
              ))}
            </div>
            <label className="admin-check">
              <input
                type="checkbox"
                checked={visible}
                onChange={(event) => setVisible(event.target.checked)}
              />
              Show in shop
            </label>
          </div>

          <section className="admin-photo-card">
            <h2>Photo</h2>
            {preview ? (
              <img className="admin-photo-preview" src={preview} alt="Current product image" />
            ) : (
              <div className="admin-photo-empty">
                <svg
                  aria-hidden="true"
                  width="40"
                  height="40"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="3" y="3" width="18" height="18" rx="3" />
                  <circle cx="9" cy="9" r="2" />
                  <path d="M21 15l-5-5L5 21" />
                </svg>
                No photo yet
              </div>
            )}
            <div className="field admin-photo-field">
              <label htmlFor="product-photo">Photo URL</label>
              <input
                id="product-photo"
                type="text"
                placeholder="https://… or /seed-photos/…"
                value={photoUrl}
                onChange={(event) => setPhotoUrl(event.target.value)}
              />
            </div>
            {error ? <p className="status-error">{error}</p> : null}
            <button type="submit" className="btn btn-green" disabled={saving}>
              {isNew ? "Add product" : "Save product"}
            </button>
            <Link className="admin-cancel" to="/admin/products">
              Cancel
            </Link>
          </section>
        </form>
      ) : null}
    </>
  );
}
