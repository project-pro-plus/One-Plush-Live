import "server-only";
import { trusted } from "mongoose";
import QRCode from "qrcode";
import { getStoreContent } from "@/lib/content/site";
import { ensureInvoiceNumber } from "@/lib/orders/lifecycle";
import { PAYMENT_LABEL } from "@/lib/orders/status";
import { Setting } from "@/models/Content";
import { Order, ORDER_STATUSES, type OrderDoc } from "@/models/Order";

export type PrintKind = "invoice" | "packing" | "label";
export type PrintWidth = "80mm" | "100mm" | "a4";

export type PrintOrder = {
  id: string;
  orderNumber: string;
  invoiceNumber: string | null;
  placedAt: Date;
  printed: boolean;
  paymentLabel: string;
  paid: boolean;
  /** Cash the courier collects (0 when already paid). */
  collectCents: number;
  customer: { name: string; phone: string; email: string };
  address: string[];
  district: string;
  items: {
    title: string;
    brand: string;
    variant: string | null;
    sku: string;
    qty: number;
    unitCents: number;
    lineCents: number;
    preorder: boolean;
    gift: boolean;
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
  discounts: { label: string; amountCents: number }[];
  waybill: string | null;
  courier: string;
  giftMessage: string | null;
  note: string | null;
  qrSvg: string;
};

export type PrintStore = {
  name: string;
  address: string | null;
  phone: string;
  email: string;
  website: string;
  vatNumber: string | null;
  footer: string;
  returnLine: string;
  pickupAddress: string | null;
};

/** Orders ready to go out that have never had an invoice printed. */
export const UNPRINTED_STATUSES = ["paid", "processing", "packed"] as const;

export async function printWidthSetting(): Promise<PrintWidth> {
  const s = await Setting.findById("store").select("invoice.printerWidth").lean();
  return (s?.invoice?.printerWidth as PrintWidth | undefined) ?? "80mm";
}

export async function loadPrintJob(opts: {
  ids?: string[];
  unprinted?: boolean;
  status?: string;
  kind: PrintKind;
}): Promise<{ orders: PrintOrder[]; store: PrintStore }> {
  const filter: Record<string, unknown> = {};
  if (opts.ids?.length) filter._id = trusted({ $in: opts.ids.slice(0, 200) });
  else if (opts.unprinted) {
    filter["invoice.printed"] = trusted({ $ne: true });
    filter.status = (ORDER_STATUSES as readonly string[]).includes(opts.status ?? "")
      ? opts.status
      : trusted({ $in: [...UNPRINTED_STATUSES] });
  } else return { orders: [], store: await loadStore() };

  const found = await Order.find(filter).sort({ placedAt: 1 }).limit(200).lean();
  // Keep the order of the ticked rows; bulk runs go oldest first.
  const byId = new Map(found.map((o) => [String(o._id), o]));
  const list = opts.ids?.length ? opts.ids.flatMap((id) => byId.get(id) ?? []) : found;

  const [store, numbers] = await Promise.all([
    loadStore(),
    // An invoice gets its number the first time it is printed (never for packing slips or labels).
    opts.kind === "invoice"
      ? Promise.all(list.map((o) => (o.invoice?.number ? o.invoice.number : ensureInvoiceNumber(o._id))))
      : Promise.resolve(list.map((o) => o.invoice?.number ?? null)),
  ]);
  const orders = await Promise.all(list.map((o, i) => toPrint(o as OrderDoc & { _id: unknown }, numbers[i], store)));
  return { orders, store };
}

async function loadStore(): Promise<PrintStore> {
  const [{ settings }, doc] = await Promise.all([
    getStoreContent(),
    Setting.findById("store").select("tax.vatNumber invoice delivery.pickupAddress").lean(),
  ]);
  return {
    name: settings.name,
    address: settings.location.address,
    phone: settings.phone.display,
    email: settings.email,
    website: settings.domain,
    vatNumber: doc?.tax?.vatNumber?.trim() || null,
    footer: doc?.invoice?.footerText?.trim() || "Thank you for shopping with ONE PLUSH.",
    returnLine:
      doc?.invoice?.returnPolicyLine?.trim() ||
      "Unopened items can be returned within 7 days. See oneplush.lk/returns.",
    pickupAddress: doc?.delivery?.pickupAddress?.trim() || settings.location.address,
  };
}

async function toPrint(
  o: OrderDoc & { _id: unknown },
  invoiceNumber: string | null,
  store: PrintStore,
): Promise<PrintOrder> {
  const a = o.shippingAddress!;
  const pay = o.payment!;
  const paid = pay.status === "paid";
  const collectCents = pay.method === "cod" && !paid ? o.pricing!.totalCents : 0;
  const track = `https://${store.website}/track?order=${encodeURIComponent(o.orderNumber)}`;
  return {
    id: String(o._id),
    orderNumber: o.orderNumber,
    invoiceNumber,
    placedAt: o.placedAt,
    printed: !!o.invoice?.printed,
    paymentLabel: PAYMENT_LABEL[pay.method],
    paid,
    collectCents,
    customer: {
      name: `${o.customer!.firstName} ${o.customer!.lastName}`,
      phone: o.customer!.phone,
      email: o.customer!.email,
    },
    address: [
      `${a.firstName} ${a.lastName}`,
      a.line1,
      a.line2,
      [a.city, a.postalCode].filter(Boolean).join(" "),
      `${a.district} District`,
      a.landmark ? `Near ${a.landmark}` : null,
    ].filter((l): l is string => !!l),
    district: a.district,
    items: o.items.map((i) => ({
      title: i.title,
      brand: i.brandName ?? "",
      variant: i.variantName ?? null,
      sku: i.sku,
      qty: i.qty,
      unitCents: i.unitPriceCents,
      lineCents: i.unitPriceCents * i.qty,
      preorder: i.availability === "preorder",
      gift: !!i.isGift,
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
    waybill: o.courier?.waybill || null,
    courier: o.courier?.provider || "Pronto Lanka",
    giftMessage: o.giftWrap ? o.giftMessage || null : null,
    note: o.customerNote || null,
    qrSvg: await QRCode.toString(track, { type: "svg", margin: 0, errorCorrectionLevel: "M" }),
  };
}
