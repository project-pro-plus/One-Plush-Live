import "server-only";
import { createElement } from "react";
import { AdminNewOrder, OrderConfirmation, OrderUpdate, PaymentFailed } from "@/emails/orders";
import { SITE_URL } from "@/emails/layout";
import { notifyStaff } from "@/lib/admin/notify";
import { deriveToken } from "@/lib/auth/crypto";
import { getCheckoutSettings } from "@/lib/config/store-settings";
import { connectDb } from "@/lib/db/connect";
import { sendEmailSafe } from "@/lib/email/send";
import { formatCents } from "@/lib/format";
import type { OrderStatus } from "@/lib/orders/status";
import { toOrderView, type OrderView } from "@/lib/orders/view";
import { Order } from "@/models/Order";

/** The customer's private link to an order (the same one every time). */
export const orderLink = (checkoutKey: string) => `${SITE_URL}/order/${deriveToken("order-view", checkoutKey)}`;

async function load(orderId: string): Promise<{ order: OrderView; url: string } | null> {
  await connectDb();
  const o = await Order.findById(orderId).select("+checkoutKey").lean();
  if (!o) return null;
  return { order: toOrderView(o as never), url: o.checkoutKey ? orderLink(o.checkoutKey) : SITE_URL };
}

const bankInstructions = async (order: OrderView) =>
  order.payment.method === "bank_transfer" && order.payment.status !== "paid"
    ? (await getCheckoutSettings()).bankTransfer.instructions
    : undefined;

export async function sendOrderConfirmation(orderId: string) {
  const x = await load(orderId);
  if (!x) return;
  await sendEmailSafe({
    to: x.order.customer.email,
    subject: `Your ONE PLUSH order ${x.order.orderNumber}`,
    react: createElement(OrderConfirmation, { ...x, bankInstructions: await bankInstructions(x.order) }),
    from: "hello",
  });
}

/** Order confirmed: the customer's confirmation, the store's alert and the dashboard bell. */
export async function sendOrderPlaced(orderId: string) {
  const x = await load(orderId);
  if (!x) return;
  const { order } = x;
  const total = formatCents(order.pricing.totalCents);
  const staff = process.env.ADMIN_ALERT_EMAIL?.trim();
  await Promise.all([
    sendOrderConfirmation(orderId),
    notifyStaff({
      type: "new_order",
      title: `New order ${order.orderNumber}`,
      body: `${order.customer.firstName} ${order.customer.lastName} · ${total}`,
      href: `/admin/orders/${order.id}`,
      roles: ["super_admin", "admin", "manager", "order_staff"],
    }),
    staff &&
      sendEmailSafe({
        to: staff,
        subject: `New order ${order.orderNumber} · ${total}`,
        react: createElement(AdminNewOrder, { order }),
      }),
  ]);
}

export async function sendPaymentFailed(orderId: string) {
  const x = await load(orderId);
  if (!x || x.order.status !== "pending_payment") return;
  await sendEmailSafe({
    to: x.order.customer.email,
    subject: `Payment didn’t go through for order ${x.order.orderNumber}`,
    react: createElement(PaymentFailed, x),
    from: "hello",
  });
}

const SUBJECT: Partial<Record<OrderStatus, string>> = {
  paid: "We’ve received your payment for order",
  handed_to_courier: "On its way: your ONE PLUSH order",
  out_for_delivery: "Arriving today: your ONE PLUSH order",
  delivered: "Delivered: your ONE PLUSH order",
  cancelled: "Your ONE PLUSH order was cancelled:",
  refunded: "Your refund for order",
  returned: "We’ve received your return for order",
};
/** Statuses the customer hears about by email. */
export const emailsCustomer = (s: OrderStatus) => s in SUBJECT;

export async function sendStatusEmail(orderId: string, status: OrderStatus, message?: string) {
  const x = await load(orderId);
  if (!x || !SUBJECT[status]) return;
  await sendEmailSafe({
    to: x.order.customer.email,
    subject: `${SUBJECT[status]} ${x.order.orderNumber}`,
    react: createElement(OrderUpdate, { ...x, status, message }),
    from: "hello",
  });
}

/** A note from the team that the customer should see (also shown on their order page). */
export async function sendOrderMessage(orderId: string, message: string) {
  const x = await load(orderId);
  if (!x) return;
  await sendEmailSafe({
    to: x.order.customer.email,
    subject: `A note about your ONE PLUSH order ${x.order.orderNumber}`,
    react: createElement(OrderUpdate, { ...x, status: x.order.status, message, personal: true }),
    from: "hello",
  });
}
