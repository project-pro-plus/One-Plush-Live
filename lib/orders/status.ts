import type { OrderDoc } from "@/models/Order";

/** Order statuses: names, and which step may follow which. Client-safe. */
export type OrderStatus = OrderDoc["status"];

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: "Pending payment",
  paid: "Paid",
  processing: "Processing",
  packed: "Packed",
  handed_to_courier: "Handed to courier",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
  refunded: "Refunded",
  returned: "Returned",
  failed: "Failed",
};

/** What the customer reads. */
export const CUSTOMER_STATUS: Record<OrderStatus, string> = {
  pending_payment: "Waiting for your payment",
  paid: "Payment received",
  processing: "We’re getting your order ready",
  packed: "Packed",
  handed_to_courier: "With Pronto Lanka",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
  refunded: "Refunded",
  returned: "Returned",
  failed: "Payment didn’t go through",
};

export const PAYMENT_LABEL: Record<NonNullable<OrderDoc["payment"]>["method"], string> = {
  payhere: "Card or mobile wallet (PayHere)",
  cod: "Cash on delivery",
  bank_transfer: "Bank transfer",
};

export const PAYMENT_STATUS_LABEL: Record<NonNullable<OrderDoc["payment"]>["status"], string> = {
  pending: "Pending",
  awaiting_slip: "Awaiting transfer",
  paid: "Paid",
  failed: "Failed",
  cancelled: "Cancelled",
  refunded: "Refunded",
  partially_refunded: "Partly refunded",
  chargeback: "Chargeback",
};

/** Steps staff can choose. "Paid" is never one of them: payments are confirmed separately. */
export const NEXT_STATUS: Record<OrderStatus, OrderStatus[]> = {
  pending_payment: ["cancelled"],
  paid: ["processing", "packed", "handed_to_courier", "cancelled"],
  processing: ["packed", "handed_to_courier", "cancelled"],
  packed: ["handed_to_courier", "processing", "cancelled"],
  handed_to_courier: ["out_for_delivery", "delivered", "returned"],
  out_for_delivery: ["delivered", "returned"],
  delivered: ["returned"],
  cancelled: [],
  refunded: [],
  returned: [],
  failed: ["cancelled"],
};

/** The goods have left the shelf (stock is sold, not just held). */
export const STOCK_SOLD: OrderStatus[] = [
  "paid",
  "processing",
  "packed",
  "handed_to_courier",
  "out_for_delivery",
  "delivered",
];
export const CLOSED: OrderStatus[] = ["cancelled", "failed", "refunded", "returned"];
/** Confirmed orders: what sales figures and invoices are based on. */
export const CONFIRMED: OrderStatus[] = STOCK_SOLD;
