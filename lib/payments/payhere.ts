import "server-only";
import { createHash } from "node:crypto";
import { safeEqual } from "@/lib/auth/crypto";
import type { OrderView } from "@/lib/orders/view";
import { payhereLive } from "@/lib/config/app";

/**
 * PayHere Checkout (Section 8). The shopper's browser POSTs a signed form to PayHere's
 * own page, so card details never touch this site. The merchant secret stays on the
 * server and is only ever used to make and check these signatures.
 */
export type PayHereConfig = { merchantId: string; secret: string; live: boolean };

export function payHereConfig(): PayHereConfig | null {
  const merchantId = process.env.PAYHERE_MERCHANT_ID?.trim();
  const secret = process.env.PAYHERE_MERCHANT_SECRET?.trim();
  if (!merchantId || !secret) return null;
  return { merchantId, secret, live: payhereLive() };
}

const md5 = (v: string) => createHash("md5").update(v).digest("hex").toUpperCase();
export const payHereHost = (live: boolean) => (live ? "https://www.payhere.lk" : "https://sandbox.payhere.lk");

/** 1250000 → "12500.00": two decimals, no commas, no floating point. */
export function amountText(cents: number): string {
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;
}

/** "12500.00" → 1250000; null when it isn't a plain amount. */
export function amountCents(text: string): number | null {
  const m = /^(\d{1,10})(?:\.(\d{1,2}))?$/.exec(text.trim());
  return m ? Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0")) : null;
}

export function checkoutHash(c: Pick<PayHereConfig, "merchantId" | "secret">, orderId: string, amount: string) {
  return md5(c.merchantId + orderId + amount + "LKR" + md5(c.secret));
}

export type Notification = {
  merchant_id: string;
  order_id: string;
  payment_id: string;
  payhere_amount: string;
  payhere_currency: string;
  status_code: string;
  md5sig: string;
};

export function notificationSignature(secret: string, n: Omit<Notification, "md5sig" | "payment_id">) {
  return md5(n.merchant_id + n.order_id + n.payhere_amount + n.payhere_currency + n.status_code + md5(secret));
}

export function isGenuine(c: PayHereConfig, n: Notification): boolean {
  return n.merchant_id === c.merchantId && safeEqual(notificationSignature(c.secret, n), n.md5sig.toUpperCase());
}

/** The hidden form that takes the shopper to PayHere. */
export function checkoutForm(c: PayHereConfig, order: OrderView, siteUrl: string, token: string) {
  const amount = amountText(order.pricing.totalCents);
  return {
    action: `${payHereHost(c.live)}/pay/checkout`,
    fields: {
      merchant_id: c.merchantId,
      return_url: `${siteUrl}/order/${token}?payment=done`,
      cancel_url: `${siteUrl}/order/${token}?payment=cancelled`,
      notify_url: `${siteUrl}/api/payhere/notify`,
      order_id: order.orderNumber,
      items: `ONE PLUSH order ${order.orderNumber}`,
      currency: "LKR",
      amount,
      first_name: order.customer.firstName,
      last_name: order.customer.lastName,
      email: order.customer.email,
      phone: order.customer.phone,
      address: order.shipTo.line,
      city: order.shipTo.city,
      country: "Sri Lanka",
      hash: checkoutHash(c, order.orderNumber, amount),
    },
  };
}

/* ───────────────────────────── Retrieval API (reconciliation) ───────────────────────────── */

export type RemotePayment = { payment_id: number | string; status: string; amount: number; currency: string };

/** Asks PayHere which payments it holds for an order. Needs PAYHERE_APP_ID and PAYHERE_APP_SECRET. */
export async function findRemotePayments(orderNumber: string): Promise<RemotePayment[]> {
  const id = process.env.PAYHERE_APP_ID?.trim();
  const secret = process.env.PAYHERE_APP_SECRET?.trim();
  if (!id || !secret) throw new Error("PayHere app keys are not set");
  const host = payHereHost(payhereLive());
  const auth = await fetch(`${host}/merchant/v1/oauth/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    signal: AbortSignal.timeout(10_000),
  });
  if (!auth.ok) throw new Error(`PayHere sign-in failed (${auth.status})`);
  const { access_token } = (await auth.json()) as { access_token: string };
  const res = await fetch(`${host}/merchant/v1/payment/search?order_id=${encodeURIComponent(orderNumber)}`, {
    headers: { Authorization: `Bearer ${access_token}` },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`PayHere search failed (${res.status})`);
  const body = (await res.json()) as { data?: RemotePayment[] | null };
  return body.data ?? [];
}
