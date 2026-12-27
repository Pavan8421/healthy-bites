import type { OrderStatus } from "../api/types";
import { statusLabel } from "../lib/format";

export function StatusPill({ status }: { status: OrderStatus }) {
  return <span className={`status-pill status-${status}`}>{statusLabel(status)}</span>;
}
