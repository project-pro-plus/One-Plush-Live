import { Badge, type Tone } from "@/components/admin/ui";
import { PAYMENT_STATUS_LABEL, STATUS_LABEL, type OrderStatus } from "@/lib/orders/status";
import type { OrderDoc } from "@/models/Order";

type PayStatus = NonNullable<OrderDoc["payment"]>["status"];

const STATUS_TONE: Record<OrderStatus, Tone> = {
  pending_payment: "warn",
  paid: "ink",
  processing: "ink",
  packed: "ink",
  handed_to_courier: "neutral",
  out_for_delivery: "neutral",
  delivered: "good",
  cancelled: "bad",
  refunded: "neutral",
  returned: "neutral",
  failed: "bad",
};
const PAY_TONE: Record<PayStatus, Tone> = {
  pending: "warn",
  awaiting_slip: "warn",
  paid: "good",
  failed: "bad",
  cancelled: "neutral",
  refunded: "neutral",
  partially_refunded: "neutral",
  chargeback: "bad",
};

export const OrderStatusBadge = ({ status }: { status: OrderStatus }) => (
  <Badge tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge>
);
export const PaymentBadge = ({ status }: { status: PayStatus }) => (
  <Badge tone={PAY_TONE[status]}>{PAYMENT_STATUS_LABEL[status]}</Badge>
);
