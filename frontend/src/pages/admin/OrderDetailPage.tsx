import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getAdminOrder, updateAdminOrderStatus } from "../../api/admin";
import type { AdminOrder, OrderStatus } from "../../api/types";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";
import { formatInr, ORDER_STATUSES, sizeLabel } from "../../lib/format";

export function OrderDetailPage() {
  const { id } = useParams();
  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!id) {
      return;
    }

    getAdminOrder(id)
      .then((data) => {
        if (!cancelled) {
          setOrder(data);
          setError("");
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load the order");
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

  async function changeStatus(status: OrderStatus) {
    if (!order || status === order.status || saving) {
      return;
    }
    setSaving(true);
    setError("");
    try {
      const updated = await updateAdminOrderStatus(order.id, status);
      setOrder(updated);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not update the status");
    } finally {
      setSaving(false);
    }
  }

  if (!id) {
    return (
      <>
        <div className="admin-head">
          <h1>Order</h1>
          <Link to="/admin/orders">← All orders</Link>
        </div>
        <ErrorState message="Order not found" />
      </>
    );
  }

  return (
    <>
      <div className="admin-head">
        <h1>{order ? `Order #${order.order_number}` : "Order"}</h1>
        <Link to="/admin/orders">← All orders</Link>
      </div>

      {loading ? <LoadingState label="Loading order…" /> : null}
      {error ? <ErrorState message={error} /> : null}

      {order ? (
        <div className="admin-split">
          <div className="admin-stack">
            <section className="admin-card admin-customer">
              <h2>Customer</h2>
              <strong>{order.customer_name}</strong>
              <br />
              {order.customer_email}
              <br />
              {order.customer_phone}
              <br />
              {order.delivery_address} — {order.pin_code}
              {order.remarks ? (
                <>
                  <br />
                  <span className="admin-remarks">Remarks: {order.remarks}</span>
                </>
              ) : null}
            </section>
            <section className="admin-card admin-items">
              <h2>Items</h2>
              {order.items.map((item) => (
                <div className="admin-item-row" key={`${item.product_name}-${item.size}`}>
                  <span>
                    {item.product_name}, {sizeLabel(item.size)} × {item.quantity}
                  </span>
                  <span>{formatInr(item.line_total_inr)}</span>
                </div>
              ))}
              <div className="admin-item-total">
                <span>Total</span>
                <span>{formatInr(order.total_inr)}</span>
              </div>
            </section>
          </div>
          <section className="admin-card admin-status-list">
            <h2>Order status</h2>
            {ORDER_STATUSES.map((item) => {
              const active = order.status === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  className={
                    active
                      ? `admin-status-btn admin-status-btn-active status-${item.value}`
                      : "admin-status-btn"
                  }
                  aria-pressed={active}
                  disabled={saving}
                  onClick={() => changeStatus(item.value)}
                >
                  <span>{item.label}</span>
                  <span>{active ? "✓" : ""}</span>
                </button>
              );
            })}
          </section>
        </div>
      ) : null}
    </>
  );
}
