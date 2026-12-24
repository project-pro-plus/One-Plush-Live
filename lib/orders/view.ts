import "server-only";
import { artFor, type ProductArtSpec } from "@/lib/catalog/art";
import { sha256 } from "@/lib/auth/crypto";
import type { PaymentMethod } from "@/lib/cart/types";
import { connectDb } from "@/lib/db/connect";
import { toAsset, type ImageRef } from "@/lib/media/ref";
import type { MediaAsset } from "@/lib/media/url";
import { orderTokenSchema } from "@/lib/validation/checkout";
import { Order, type OrderDoc } from "@/models/Order";

/** Plain order data for the confirmation page and emails. */
export type OrderView = {
  id: string;
  orderNumber: string;
  isGuest: boolean;
  placedAt: string;
  status: OrderDoc["status"];
  customer: { email: string; phone: string; firstName: string; lastName: string };
  items: {
    id: string;
    variantId: string;
    isGift: boolean;
    title: string;
    brandName: string;
    variant: string | null;
    sku: string;
    slug: string | null;
    qty: number;
    unitPriceCents: number;
    lineCents: number;
    preOrderEtaDays: number | null;
    image: MediaAsset | null;
    art: ProductArtSpec;
  }[];
  pricing: {
    subtotalCents: number;
    discountCents: number;
    deliveryCents: number;
    codFeeCents: number;
    giftWrapCents: number;
    taxCents: number;
    totalCents: number;
  };
  /** What was taken off, and why. */
  discounts: { label: string; amountCents: number }[];
  address: string[];
  shipTo: { line: string; city: string; district: string };
  delivery: { method: "standard" | "express"; eta: string };
  giftWrap: boolean;
  giftMessage: string | null;
  note: string | null;
  payment: { method: PaymentMethod; status: PaymentStatus; refundedCents: number };
  courier: { waybill: string | null; trackingUrl: string | null };
  /** Steps so far, and messages from the store. */
  timeline: { at: string; status: OrderDoc["status"] | null; text: string | null }[];
  invoiceNumber: string | null;
  /** Pay before this, or the order is cancelled. */
  heldUntil: string | null;
};

export type PaymentStatus = NonNullable<OrderDoc["payment"]>["status"];
type Lean = OrderDoc & { _id: unknown };

export function toOrderView(o: Lean): OrderView {
  const a = o.shippingAddress!;
  return {
    id: String(o._id),
    orderNumber: o.orderNumber,
    isGuest: !o.user,
    placedAt: o.placedAt.toISOString(),
    status: o.status,
    customer: {
      email: o.customer!.email,
      phone: o.customer!.phone,
      firstName: o.customer!.firstName,
      lastName: o.customer!.lastName,
    },
    items: o.items.map((i) => ({
      id: String((i as unknown as { _id: unknown })._id),
      variantId: String(i.variantId),
      isGift: !!i.isGift,
      title: i.title,
      brandName: i.brandName ?? "",
      variant: i.variantName ?? null,
      sku: i.sku,
      slug: i.slug ?? null,
      qty: i.qty,
      unitPriceCents: i.unitPriceCents,
      lineCents: i.unitPriceCents * i.qty,
      preOrderEtaDays: i.preOrderEtaDays ?? null,
      image: toAsset(i.image as ImageRef | undefined),
      art: artFor({ slug: i.slug ?? i.sku, categoryPath: i.categoryPath ?? "" }),
    })),
    pricing: {
      subtotalCents: o.pricing!.subtotalCents,
      discountCents: o.pricing!.discountCents ?? 0,
      deliveryCents: o.pricing!.deliveryCents ?? 0,
      codFeeCents: o.pricing!.codFeeCents ?? 0,
      giftWrapCents: o.pricing!.giftWrapCents ?? 0,
      taxCents: o.pricing!.taxCents ?? 0,
      totalCents: o.pricing!.totalCents,
    },
    discounts: o.discounts
      .filter((d) => (d.amountCents ?? 0) > 0)
      .map((d) => ({
        label: d.code ? `Discount (${d.code})` : d.label || "Discount",
        amountCents: d.amountCents ?? 0,
      })),
    shipTo: { line: [a.line1, a.line2].filter(Boolean).join(", "), city: a.city, district: a.district },
    address: [
      `${a.firstName} ${a.lastName}`,
      a.line1,
      a.line2,
      [a.city, a.postalCode].filter(Boolean).join(" "),
      `${a.district} District, ${a.province} Province`,
      a.landmark ? `Near ${a.landmark}` : null,
      a.phone,
    ].filter((l): l is string => !!l),
    delivery: { method: o.delivery?.method ?? "standard", eta: o.delivery?.estimatedDays ?? "" },
    giftWrap: !!o.giftWrap,
    giftMessage: o.giftMessage || null,
    note: o.customerNote || null,
    payment: {
      method: o.payment!.method,
      status: o.payment!.status,
      refundedCents: o.payment!.refundedCents ?? 0,
    },
    courier: { waybill: o.courier?.waybill || null, trackingUrl: o.courier?.trackingUrl || null },
    timeline: [
      ...o.statusHistory.map((h) => ({ at: h.at.toISOString(), status: h.status ?? null, text: null })),
      ...o.notes.filter((n) => !n.internal).map((n) => ({ at: n.at.toISOString(), status: null, text: n.body })),
    ].sort((x, y) => x.at.localeCompare(y.at)),
    invoiceNumber: o.invoice?.number ?? null,
    heldUntil:
      o.status === "pending_payment" && o.stockReservedUntil ? new Date(o.stockReservedUntil).toISOString() : null,
  };
}

/** Opens an order by its secret link. The link is the permission, so it is 256-bit random and only its hash is stored. */
export async function getOrderByToken(token: string): Promise<OrderView | null> {
  if (!orderTokenSchema.safeParse(token).success) return null;
  await connectDb();
  const o = await Order.findOne({ accessTokenHash: sha256(token) }).lean();
  return o ? toOrderView(o as Lean) : null;
}

export async function getOrderById(id: string): Promise<OrderView | null> {
  await connectDb();
  const o = await Order.findById(id).lean();
  return o ? toOrderView(o as Lean) : null;
}
