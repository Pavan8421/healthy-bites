import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getAdminOrders } from "../../api/admin";
import type { OrderListItem, OrderStatus } from "../../api/types";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";
import { StatusPill } from "../../components/StatusPill";
import { formatInr, ORDER_STATUSES } from "../../lib/format";

const FILTERS: { label: string; value: "all" | OrderStatus }[] = [
  { label: "All", value: "all" },
  ...ORDER_STATUSES,
];

export function OrdersPage() {
  const [filter, setFilter] = useState<"all" | OrderStatus>("all");
  const [orders, setOrders] = useState<OrderListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    getAdminOrders(filter === "all" ? undefined : filter)
      .then((data) => {
        if (!cancelled) {
          setOrders(data);
          setError("");
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load orders");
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
  }, [filter]);

  return (
    <>
      <div className="admin-head">
        <h1>Orders</h1>
      </div>

      <div className="admin-filters">
        {FILTERS.map((item) => (
          <button
            key={item.value}
            type="button"
            className={item.value === filter ? "admin-filter admin-filter-active" : "admin-filter"}
            onClick={() => {
              if (item.value === filter) {
                return;
              }
              setFilter(item.value);
              setLoading(true);
            }}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? <LoadingState label="Loading orders…" /> : null}
      {error ? <ErrorState message={error} /> : null}

      {!loading && !error ? (
        <>
          <div className="admin-table">
            <div className="admin-table-head">
              <span>Order</span>
              <span>Customer</span>
              <span>Total</span>
              <span>Status</span>
              <span></span>
            </div>
            {orders.map((order) => (
              <div className="admin-table-row" key={order.id}>
                <strong>#{order.order_number}</strong>
                <span>{order.customer_name}</span>
                <span>{formatInr(order.total_inr)}</span>
                <span>
                  <StatusPill status={order.status} />
                </span>
                <Link to={`/admin/orders/${order.id}`}>View →</Link>
              </div>
            ))}
          </div>
          <div className="admin-order-cards">
            {orders.map((order) => (
              <Link className="admin-order-card" key={order.id} to={`/admin/orders/${order.id}`}>
                <span className="admin-order-card-top">
                  <strong>#{order.order_number}</strong>
                  <StatusPill status={order.status} />
                </span>
                <span className="admin-order-card-bottom">
                  <span>{order.customer_name}</span>
                  <strong>{formatInr(order.total_inr)}</strong>
                </span>
              </Link>
            ))}
          </div>
          {orders.length === 0 ? <p className="admin-muted">No orders in this filter.</p> : null}
        </>
      ) : null}
    </>
  );
}
