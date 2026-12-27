import { Link, useParams } from "react-router-dom";
import { readLastOrder } from "../../api/orders";
import { formatInr } from "../../lib/format";

export function OrderPlacedPage() {
  const { orderNumber } = useParams();
  const order = readLastOrder();
  const matched = order && order.order_number === orderNumber ? order : null;

  return (
    <main className="order-page">
      <section className="order-card">
        <img src="/brand/logo.svg" alt="" />
        {matched ? (
          <>
            <h1>Order placed. Thank you!</h1>
            <p>
              Order <strong>#{matched.order_number}</strong> · {formatInr(matched.total_inr)}
              <br />
              We will call or WhatsApp you to confirm before dispatch.
            </p>
          </>
        ) : (
          <>
            <h1>Order placed. Thank you!</h1>
            <p>
              We could not reload this confirmation. If you just placed an order, keep
              this tab open or continue shopping.
            </p>
          </>
        )}
        <Link className="btn btn-green" to="/shop">
          Continue shopping
        </Link>
      </section>
    </main>
  );
}
