import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getAdminOverview } from "../../api/admin";
import type { Overview } from "../../api/types";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";
import { StatusPill } from "../../components/StatusPill";
import { formatInr } from "../../lib/format";

export function OverviewPage() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    getAdminOverview()
      .then((data) => {
        if (!cancelled) {
          setOverview(data);
          setError("");
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load overview");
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

  return (
    <>
      <div className="admin-head">
        <h1>Overview</h1>
      </div>

      {loading ? <LoadingState label="Loading overview…" /> : null}
      {error ? <ErrorState message={error} /> : null}

      {overview ? (
        <>
          <div className="overview-cards">
            <div className="overview-card overview-card-new">
              <span>New orders</span>
              <strong>{overview.new_orders}</strong>
            </div>
            <div className="overview-card overview-card-progress">
              <span>In progress</span>
              <strong>{overview.in_progress}</strong>
            </div>
            <div className="overview-card overview-card-delivered">
              <span>Delivered</span>
              <strong>{overview.delivered}</strong>
            </div>
            <div className="overview-card overview-card-sales">
              <span>Delivered sales</span>
              <strong>{formatInr(overview.delivered_sales_inr)}</strong>
            </div>
          </div>

          <h2 className="admin-section-title">Recent orders</h2>
          <div className="admin-table">
            <div className="admin-table-head">
              <span>Order</span>
              <span>Customer</span>
              <span>Total</span>
              <span>Status</span>
              <span></span>
            </div>
            {overview.recent_orders.map((order) => (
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
            {overview.recent_orders.map((order) => (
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
        </>
      ) : null}
    </>
  );
}
