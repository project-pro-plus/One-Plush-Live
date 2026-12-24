import "server-only";
import mongoose from "mongoose";
import { z } from "zod";
import { notifyStaff } from "@/lib/admin/notify";
import { connectDb } from "@/lib/db/connect";
import { sendOrderPlaced, sendPaymentFailed } from "@/lib/orders/emails";
import { settlePaid } from "@/lib/orders/lifecycle";
import type { Touched } from "@/lib/orders/stock";
import { amountCents, isGenuine, payHereConfig } from "@/lib/payments/payhere";
import { rateLimit } from "@/lib/security/rate-limit";
import { Order, Payment } from "@/models/Order";

/**
 * PayHere → our server. The only place an online payment is ever accepted: the
 * page the shopper comes back to just reads the result.
 */
const text = (max: number) => z.string().trim().max(max);
const schema = z.object({
  merchant_id: text(40).min(1),
  order_id: text(40).min(1),
  payment_id: text(60).min(1),
  payhere_amount: text(20).min(1),
  payhere_currency: text(8).min(1),
  status_code: z.enum(["2", "0", "-1", "-2", "-3"]),
  md5sig: z.string().regex(/^[A-Fa-f0-9]{32}$/),
  method: text(30).optional(),
  status_message: text(300).optional(),
  card_holder_name: text(100).optional(),
  card_no: text(30).optional(),
  card_expiry: text(10).optional(),
});

const STATUS = { "2": "paid", "0": "pending", "-1": "cancelled", "-2": "failed", "-3": "chargeback" } as const;
/** PayHere says "pending" while a bank is still deciding: keep the stock while it does. */
const PENDING_HOLD = 24 * 3600_000;

export type NotifyResult = {
  status: "ok" | "duplicate" | "invalid" | "mismatch" | "unknown_order";
  touched: Touched[];
  /** Emails and alerts, to run once PayHere has its answer. */
  followUp?: () => Promise<unknown>;
};
const plain = (status: NotifyResult["status"], followUp?: NotifyResult["followUp"]): NotifyResult => ({
  status,
  touched: [],
  followUp,
});

export async function handleNotification(raw: Record<string, string>, ip: string): Promise<NotifyResult> {
  const config = payHereConfig();
  const parsed = schema.safeParse(raw);
  if (!config || !parsed.success) return plain("invalid");
  const n = parsed.data;
  const conn = await connectDb();
  const amount = amountCents(n.payhere_amount);
  const record = {
    orderNumber: n.order_id,
    paymentId: n.payment_id,
    statusCode: Number(n.status_code),
    status: STATUS[n.status_code],
    method: n.method,
    amountCents: amount ?? undefined,
    currency: n.payhere_currency,
    cardMask: n.card_no,
    raw: { ...n },
  };

  if (!isGenuine(config, n)) {
    // Forged or misconfigured: keep evidence, but don't let anyone fill the log.
    if ((await rateLimit("payhereNotify", ip)).ok) await Payment.create({ ...record, md5Verified: false });
    return plain("invalid");
  }

  const order = await Order.findOne({ orderNumber: n.order_id });
  if (!order || order.payment!.method !== "payhere") {
    await Payment.create({ ...record, md5Verified: true });
    return plain("unknown_order", () =>
      notifyStaff({
        type: "payment_failed",
        title: `PayHere payment for an unknown order (${n.order_id})`,
        body: `Payment ${n.payment_id}. Please check it in the PayHere portal.`,
        href: "/admin/payments",
        roles: ["super_admin", "admin", "manager"],
        email: true,
      }),
    );
  }
  const href = `/admin/orders/${order._id}`;
  const matched = amount === order.pricing!.totalCents && n.payhere_currency === order.pricing!.currency;
  const idempotencyKey = `${n.payment_id}:${n.status_code}`;
  if (!matched) {
    try {
      await Payment.create({ ...record, order: order._id, md5Verified: true, amountMatched: false, idempotencyKey });
    } catch (err) {
      if ((err as { code?: number }).code === 11000) return plain("duplicate");
      throw err;
    }
    return plain("mismatch", () =>
      notifyStaff({
        type: "payment_failed",
        title: `Payment amount doesn’t match order ${order.orderNumber}`,
        body: `PayHere reported ${n.payhere_currency} ${n.payhere_amount}. The order was not marked as paid.`,
        href,
        roles: ["super_admin", "admin", "manager"],
        email: true,
      }),
    );
  }

  let touched: Touched[] = [];
  let followUp: NotifyResult["followUp"];
  try {
    await conn.connection.transaction(async (session: mongoose.ClientSession) => {
      touched = [];
      followUp = undefined;
      // The log entry and its effect are saved together: a repeat of the same notification is refused here.
      await Payment.create([{ ...record, order: order._id, md5Verified: true, amountMatched: true, idempotencyKey }], {
        session,
      });
      const o = await Order.findById(order._id).session(session);
      if (!o) return;
      const already = o.payment!.status;

      if (n.status_code === "2") {
        if (already === "paid" || already === "refunded" || already === "partially_refunded") {
          if (o.payment!.payhereId !== n.payment_id)
            followUp = () =>
              notifyStaff({
                type: "payment_failed",
                title: `Order ${o.orderNumber} was paid twice`,
                body: `Second PayHere payment: ${n.payment_id}. Please refund one of them.`,
                href,
                roles: ["super_admin", "admin", "manager"],
                email: true,
              });
          return;
        }
        const r = await settlePaid(session, o, {
          payhereId: n.payment_id,
          note: `Paid online with PayHere${n.method ? ` (${n.method})` : ""}`,
        });
        touched = r.touched;
        followUp = async () => {
          await sendOrderPlaced(String(o._id));
          if (r.shortfall)
            await notifyStaff({
              type: "payment_failed",
              title: `Order ${o.orderNumber} was paid late and is out of stock`,
              body: "The hold had already ended. Please restock it or refund the customer.",
              href,
              roles: ["super_admin", "admin", "manager"],
              email: true,
            });
        };
        return;
      }

      if (n.status_code === "-3") {
        o.payment!.status = "chargeback";
        o.notes.push({ body: `PayHere chargeback for payment ${n.payment_id}.`, internal: true });
        await o.save({ session });
        followUp = () =>
          notifyStaff({
            type: "payment_failed",
            title: `Chargeback on order ${o.orderNumber}`,
            body: "The customer’s bank took the payment back. Stop the delivery if you still can.",
            href,
            roles: ["super_admin", "admin", "manager"],
            email: true,
          });
        return;
      }

      // Pending, cancelled or failed. These can arrive late, so they never undo a payment.
      if (o.status !== "pending_payment" || already === "paid") return;
      o.payment!.status = STATUS[n.status_code];
      if (n.status_code === "0") o.stockReservedUntil = new Date(Date.now() + PENDING_HOLD);
      await o.save({ session });
      if (n.status_code === "-2")
        followUp = () =>
          Promise.all([
            sendPaymentFailed(String(o._id)),
            notifyStaff({
              type: "payment_failed",
              title: `Payment failed for ${o.orderNumber}`,
              body: n.status_message || "The customer can still try again.",
              href,
              roles: ["super_admin", "admin", "manager", "order_staff"],
              email: true,
            }),
          ]);
    });
  } catch (err) {
    if ((err as { code?: number }).code === 11000) return plain("duplicate");
    throw err;
  }
  return { status: "ok", touched, followUp };
}
