import "server-only";
import { randomUUID } from "node:crypto";
import { trusted, Types, type ClientSession } from "mongoose";
import { deriveToken, sha256 } from "@/lib/auth/crypto";
import { deliveryCost, computeTotals, split } from "@/lib/cart/pricing";
import { FALLBACK_WEIGHT_GRAMS, findZone, resolveLines } from "@/lib/cart/service";
import { provinceOf } from "@/lib/config/geo";
import { getCheckoutSettings } from "@/lib/config/store-settings";
import { connectDb } from "@/lib/db/connect";
import { BANK_TRANSFER_HOLD_HOURS } from "@/lib/orders/place";
import { moveStock, OutOfStockError, type Touched } from "@/lib/orders/stock";
import type { ManualOrderData } from "@/lib/admin/order-schemas";
import { FieldError } from "@/lib/admin/action";
import { HttpError } from "@/lib/security/http";
import { nextNumber, Order, type OrderDoc } from "@/models/Order";
import { Product } from "@/models/Product";
import { User } from "@/models/User";

type Address = Omit<NonNullable<OrderDoc["shippingAddress"]>, "isDefault">;

/**
 * A phone or WhatsApp order typed in by staff. Prices and stock come from the
 * database exactly as on the website; staff only choose the delivery fee (blank =
 * the district's rate) and an optional discount with a reason.
 */
export async function createManualOrder(
  d: ManualOrderData,
  by: string,
): Promise<{ orderId: string; orderNumber: string; touched: Touched[] }> {
  const conn = await connectDb();
  const settings = await getCheckoutSettings();

  // Same variant twice → one line.
  const qtyOf = new Map<string, number>();
  for (const l of d.lines) qtyOf.set(l.variantId, (qtyOf.get(l.variantId) ?? 0) + l.qty);
  const owners = await Product.find({ "variants._id": trusted({ $in: [...qtyOf.keys()] }) })
    .select("_id variants._id")
    .lean();
  const productOf = new Map(
    owners.flatMap((p) => p.variants.map((v) => [String((v as { _id: Types.ObjectId })._id), p._id] as const)),
  );
  const wanted = [...qtyOf].map(([variantId, qty]) => {
    const product = productOf.get(variantId);
    if (!product) throw new FieldError({ lines: "One of the products no longer exists." });
    return { product, variantId, qty };
  });
  const lines = await resolveLines(wanted, settings);
  for (const l of lines) {
    const name = l.view.variant ? `${l.view.title} (${l.view.variant})` : l.view.title;
    if (l.view.issue === "unavailable") throw new FieldError({ lines: `${name} isn’t on sale.` });
    if (l.view.issue === "sold_out" || l.shortened)
      throw new FieldError({ lines: `Only ${l.view.issue ? 0 : l.view.qty} of ${name} in stock.` });
  }

  const zone = await findZone(d.district);
  if (!zone) throw new FieldError({ district: "Delivery to this district is switched off." });
  if (d.payment === "cod" && zone.codAvailable === false)
    throw new FieldError({ payment: "Cash on delivery isn’t offered in this district." });

  const subtotalCents = lines.reduce((n, l) => n + l.price.unitPriceCents * l.price.qty, 0);
  const discountCents = Math.min(d.discount ?? 0, subtotalCents);
  if (discountCents > 0 && !d.discountLabel) throw new FieldError({ discountLabel: "Say why there is a discount" });
  const weight = lines.reduce((n, l) => n + (l.price.weightGrams || FALLBACK_WEIGHT_GRAMS) * l.price.qty, 0);
  const free = settings.freeThresholdCents > 0 && subtotalCents - discountCents >= settings.freeThresholdCents;
  const rate = deliveryCost(
    {
      baseCents: zone.standard?.baseCents ?? 0,
      baseWeightGrams: zone.standard?.baseWeightGrams ?? 1000,
      perExtraKgCents: zone.standard?.perExtraKgCents ?? 0,
      express: { available: !!zone.express?.available, surchargeCents: zone.express?.surchargeCents ?? 0 },
    },
    d.delivery,
    weight,
    free,
  );
  if (rate == null) throw new FieldError({ delivery: "Express delivery isn’t offered in this district." });
  const totals = computeTotals({
    subtotalCents,
    discountCents,
    deliveryCents: d.deliveryFee ?? rate,
    giftWrapCents: 0,
    codFeeCents: settings.cod.feeCents,
    payment: d.payment,
    vatPercent: settings.tax.vatPercent,
    pricesIncludeVat: settings.tax.pricesIncludeVat,
  });

  const perLine = split(
    discountCents,
    lines.map((l) => l.price.unitPriceCents * l.price.qty),
  );
  const items = lines.map((l, i) => ({
    product: l.product._id,
    variantId: l.variant._id,
    sku: l.variant.sku,
    title: l.product.title,
    brandName: l.product.brandName,
    variantName: l.view.variant ?? undefined,
    slug: l.product.slug,
    categoryPath: [...l.product.categoryPaths].sort((a, b) => b.length - a.length)[0],
    image: l.variant.image ?? l.product.images?.[0],
    unitPriceCents: l.price.unitPriceCents,
    qty: l.price.qty,
    lineDiscountCents: perLine[i],
    lineTotalCents: l.price.unitPriceCents * l.price.qty - perLine[i],
    availability: l.product.availability,
    preOrderEtaDays: l.view.preOrderEtaDays ?? undefined,
  }));

  const address: Address = {
    firstName: d.firstName,
    lastName: d.lastName,
    phone: d.phone,
    line1: d.line1,
    line2: d.line2 || undefined,
    city: d.city,
    district: d.district as Address["district"],
    province: provinceOf(d.district) as Address["province"],
    postalCode: d.postalCode || undefined,
    landmark: d.landmark || undefined,
  };

  const now = new Date();
  const confirmed = d.payment === "cod";
  const checkoutKey = randomUUID();
  const orderId = new Types.ObjectId();
  const year = Number(new Intl.DateTimeFormat("en", { year: "numeric", timeZone: "Asia/Colombo" }).format(now));
  const orderNumber = await nextNumber("OP", year);
  const user = await User.findOne({ email: d.email, role: "customer" }).select("_id").lean();
  const SOURCE = { phone: "Phone", whatsapp: "WhatsApp", manual: "In person" } as const;
  let touched: Touched[] = [];

  try {
    await conn.connection.transaction(async (session: ClientSession) => {
      touched = await moveStock(session, confirmed ? "sell" : "reserve", items, orderId);
      await Order.create(
        [
          {
            _id: orderId,
            orderNumber,
            user: user?._id ?? null,
            customer: { email: d.email, phone: d.phone, firstName: d.firstName, lastName: d.lastName },
            accessTokenHash: sha256(deriveToken("order-view", checkoutKey)),
            checkoutKey,
            items,
            pricing: {
              subtotalCents: totals.subtotalCents,
              discountCents: totals.discountCents,
              deliveryCents: totals.deliveryCents,
              codFeeCents: totals.codFeeCents,
              giftWrapCents: 0,
              taxCents: totals.taxCents,
              totalCents: totals.totalCents,
            },
            discounts: discountCents ? [{ kind: "promotion", label: d.discountLabel, amountCents: discountCents }] : [],
            shippingAddress: address,
            delivery: {
              method: d.delivery,
              zone: zone._id,
              district: zone.district,
              estimatedDays:
                d.delivery === "express"
                  ? (zone.express?.etaDays ?? "Next working day")
                  : (zone.standard?.etaDays ?? "2–4 working days"),
            },
            customerNote: d.note || undefined,
            payment: { method: d.payment, status: d.payment === "bank_transfer" ? "awaiting_slip" : "pending" },
            status: confirmed ? "processing" : "pending_payment",
            statusHistory: [
              {
                status: confirmed ? "processing" : "pending_payment",
                at: now,
                by: new Types.ObjectId(by),
                note: `${SOURCE[d.source]} order entered by staff`,
              },
            ],
            stockReservedUntil: confirmed ? undefined : new Date(now.getTime() + BANK_TRANSFER_HOLD_HOURS * 3600_000),
            source: d.source,
            placedAt: now,
          },
        ],
        { session },
      );
    });
  } catch (err) {
    if (err instanceof OutOfStockError)
      throw new HttpError(409, `${err.message} has just sold out. Please check the products.`);
    throw err;
  }
  return { orderId: String(orderId), orderNumber, touched };
}
