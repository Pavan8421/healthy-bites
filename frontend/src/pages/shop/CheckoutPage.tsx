import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getProducts } from "../../api/catalog";
import { createOrder, saveLastOrder } from "../../api/orders";
import type { Product } from "../../api/types";
import { useCart } from "../../cart/useCart";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";
import { formatInr, normalizeIndianMobile, sizeLabel } from "../../lib/format";

type CheckoutFields = {
  name: string;
  email: string;
  phone: string;
  address: string;
  pin: string;
  remarks: string;
};

const EMPTY_FIELDS: CheckoutFields = {
  name: "",
  email: "",
  phone: "",
  address: "",
  pin: "",
  remarks: "",
};

function validate(fields: CheckoutFields) {
  if (!fields.name.trim()) {
    return "Enter your full name.";
  }
  if (!fields.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email.trim())) {
    return "Enter a valid email address.";
  }
  if (!normalizeIndianMobile(fields.phone)) {
    return "Enter a 10-digit Indian mobile number.";
  }
  if (!fields.address.trim()) {
    return "Enter your delivery address.";
  }
  if (!/^\d{6}$/.test(fields.pin.trim())) {
    return "PIN must be 6 digits.";
  }
  return "";
}

export function CheckoutPage() {
  const navigate = useNavigate();
  const { lines, keepPublicProducts, clearCart } = useCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [fields, setFields] = useState<CheckoutFields>(EMPTY_FIELDS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let cancelled = false;

    getProducts()
      .then((data) => {
        if (cancelled) {
          return;
        }
        setProducts(data);
        keepPublicProducts(data);
        setLoadError("");
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : "Could not load checkout");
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
        lineTotal: unitPrice * line.quantity,
      },
    ];
  });
  const subtotal = rows.reduce((total, row) => total + row.lineTotal, 0);

  function updateField(key: keyof CheckoutFields, value: string) {
    setFields((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!rows.length) {
      setError("Your cart is empty.");
      return;
    }

    const problem = validate(fields);
    if (problem) {
      setError(problem);
      return;
    }

    const phone = normalizeIndianMobile(fields.phone);
    if (!phone) {
      setError("Enter a 10-digit Indian mobile number.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const order = await createOrder({
        customer_name: fields.name.trim(),
        customer_email: fields.email.trim(),
        customer_phone: phone,
        delivery_address: fields.address.trim(),
        pin_code: fields.pin.trim(),
        remarks: fields.remarks.trim() || null,
        items: rows.map(({ line }) => ({
          product_id: line.productId,
          size: line.size,
          quantity: line.quantity,
        })),
      });
      saveLastOrder(order);
      clearCart();
      navigate(`/order/${order.order_number}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not place the order");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="page">
      <h1>Checkout</h1>

      {loading ? <LoadingState label="Loading checkout…" /> : null}
      {loadError ? <ErrorState message={loadError} /> : null}

      {!loading && !loadError ? (
        rows.length ? (
          <form className="checkout-layout" noValidate onSubmit={handleSubmit}>
            <div className="checkout-form">
              <h2>Your details</h2>
              <div className="field">
                <label htmlFor="checkout-name">Full name</label>
                <input
                  id="checkout-name"
                  type="text"
                  maxLength={80}
                  placeholder="Your name"
                  value={fields.name}
                  onChange={(event) => updateField("name", event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="checkout-email">Email</label>
                <input
                  id="checkout-email"
                  type="email"
                  placeholder="name@example.com"
                  value={fields.email}
                  onChange={(event) => updateField("email", event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="checkout-phone">Phone number</label>
                <input
                  id="checkout-phone"
                  type="tel"
                  placeholder="10 digits"
                  value={fields.phone}
                  onChange={(event) => updateField("phone", event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="checkout-address">Delivery address</label>
                <textarea
                  id="checkout-address"
                  rows={3}
                  maxLength={500}
                  placeholder="House, street, area, city"
                  value={fields.address}
                  onChange={(event) => updateField("address", event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="checkout-pin">PIN code</label>
                <input
                  id="checkout-pin"
                  type="text"
                  inputMode="numeric"
                  placeholder="6 digits"
                  value={fields.pin}
                  onChange={(event) => updateField("pin", event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="checkout-remarks">Remarks (optional)</label>
                <input
                  id="checkout-remarks"
                  type="text"
                  maxLength={500}
                  placeholder="Gift packing, delivery time…"
                  value={fields.remarks}
                  onChange={(event) => updateField("remarks", event.target.value)}
                />
              </div>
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
              <div className="checkout-lines">
                {rows.map(({ line, product, lineTotal }) => (
                  <div key={`${line.productId}-${line.size}`}>
                    {product.name}, {sizeLabel(line.size)} × {line.quantity} —{" "}
                    {formatInr(lineTotal)}
                  </div>
                ))}
              </div>
              {error ? <p className="status-error checkout-error">{error}</p> : null}
              <button type="submit" className="btn btn-green" disabled={saving}>
                {saving ? "Placing order…" : "Place order"}
              </button>
              <p className="checkout-note">
                We will call or WhatsApp you to confirm before dispatch.
              </p>
            </aside>
          </form>
        ) : (
          <div className="checkout-empty">
            <p>Your cart is empty.</p>
            <Link className="btn btn-green" to="/shop">
              Continue shopping
            </Link>
          </div>
        )
      ) : null}
    </main>
  );
}
