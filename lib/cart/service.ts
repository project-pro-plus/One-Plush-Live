import "server-only";
import { trusted, type HydratedDocument, type Types } from "mongoose";
import { artFor } from "@/lib/catalog/art";
import { checkCoupon, type CouponCheck, type CouponIdentity } from "@/lib/cart/coupons";
import { computeTotals, deliveryCost, lineTotal, subtotalOf, type PriceLine } from "@/lib/cart/pricing";
import { applyPromotions, NO_PROMOS, type PromoOutcome } from "@/lib/cart/promotions";
import { activePromotions } from "@/lib/promotions/rules";
import {
  MAX_LINES,
  MAX_QTY,
  type CartLineView,
  type CartView,
  type DeliveryMethod,
  type PaymentMethod,
  type Quote,
} from "@/lib/cart/types";
import { getCheckoutSettings, type CheckoutSettings } from "@/lib/config/store-settings";
import { connectDb } from "@/lib/db/connect";
import { formatCents } from "@/lib/format";
import { toAsset, type ImageRef } from "@/lib/media/ref";
import type { CartOp } from "@/lib/validation/checkout";
import { Cart, DeliveryZone, type CartDoc, type DeliveryZoneDoc } from "@/models/Commerce";
import { Product, type ProductDoc } from "@/models/Product";

/**
 * The bag, stored on the server. It holds only "which variant, how many" — names,
 * prices, stock and discounts are looked up fresh every time it is read, so an old
 * or tampered browser can never influence what is charged.
 */

/** A signed-in customer, or a guest identified by the hash of their bag cookie. */
export type CartOwner = { userId: string } | { guestId: string };

/** A problem the shopper can fix — the message is shown to them. */
export class CartError extends Error {}

const GUEST_TTL = 30 * 24 * 3600_000;
/** Used when a variant has no weight yet, so delivery is never priced as weightless. */
export const FALLBACK_WEIGHT_GRAMS = 300;

type CartRecord = HydratedDocument<CartDoc>;
type LeanProduct = ProductDoc & { _id: Types.ObjectId };
type LeanVariant = LeanProduct["variants"][number] & { _id: Types.ObjectId };

const isUser = (o: CartOwner): o is { userId: string } => "userId" in o;
const ownerFilter = (o: CartOwner) => (isUser(o) ? { user: o.userId } : { guestId: o.guestId });
export const identityOf = (o: CartOwner | null): CouponIdentity => ({ userId: o && isUser(o) ? o.userId : null });

export async function findCart(owner: CartOwner | null): Promise<CartRecord | null> {
  if (!owner) return null;
  await connectDb();
  const cart = await Cart.findOne(ownerFilter(owner));
  // MongoDB clears expired bags about once a minute; don't show one in between.
  return cart?.expiresAt && cart.expiresAt.getTime() <= Date.now() ? null : cart;
}

/* ───────────────────────────── reading ───────────────────────────── */

export const variantLabel = (v: Pick<LeanVariant, "name" | "shade" | "size">) =>
  v.name || [v.shade?.name, v.size].filter(Boolean).join(" · ");

const leafPath = (paths: string[]) => [...paths].sort((a, b) => b.length - a.length)[0] ?? "";

/** Everything known about one bag line: what to show, and what to charge. */
export type ResolvedLine = {
  view: CartLineView;
  price: PriceLine;
  product: LeanProduct;
  variant: LeanVariant;
  /** Asked for more than there is. */
  shortened: boolean;
};

const PRODUCT_FIELDS =
  "slug title brand brandName categories primaryCategory categoryPaths images variants availability preOrderEtaDays status";

export async function resolveLines(
  items: { product: Types.ObjectId | string; variantId: Types.ObjectId | string; qty: number }[],
  settings: Pick<CheckoutSettings, "preOrderEtaDays">,
): Promise<ResolvedLine[]> {
  if (!items.length) return [];
  const products = (await Product.find({ _id: trusted({ $in: items.map((i) => i.product) }) })
    .select(PRODUCT_FIELDS)
    .lean()) as unknown as LeanProduct[];
  const byId = new Map(products.map((p) => [String(p._id), p]));

  return items.flatMap((item) => {
    const p = byId.get(String(item.product));
    const v = p?.variants.find((x) => String((x as LeanVariant)._id) === String(item.variantId)) as
      LeanVariant | undefined;
    if (!p || !v) return []; // deleted product: nothing left to show
    const preorder = p.availability === "preorder";
    const available = preorder ? MAX_QTY : Math.max(0, v.stock - v.reserved);
    const maxQty = Math.min(MAX_QTY, available);
    const issue = p.status !== "active" || !v.active ? "unavailable" : maxQty === 0 ? "sold_out" : null;
    const qty = issue ? item.qty : Math.min(item.qty, maxQty);
    const onSale = v.compareAtCents != null && v.compareAtCents > v.priceCents;
    const categoryPath = leafPath(p.categoryPaths);
    return [
      {
        product: p,
        variant: v,
        shortened: !issue && qty < item.qty,
        price: {
          productId: String(p._id),
          brandId: String(p.brand),
          categoryIds: p.categories.map(String),
          unitPriceCents: v.priceCents,
          onSale,
          qty,
          weightGrams: v.weightGrams || FALLBACK_WEIGHT_GRAMS,
        },
        view: {
          variantId: String(v._id),
          productId: String(p._id),
          slug: p.slug,
          sku: v.sku,
          title: p.title,
          brandName: p.brandName,
          variant: variantLabel(v) || null,
          priceCents: v.priceCents,
          compareAtCents: onSale ? v.compareAtCents! : null,
          qty,
          maxQty,
          lineTotalCents: v.priceCents * qty,
          availability: p.availability,
          preOrderEtaDays: preorder ? (p.preOrderEtaDays ?? settings.preOrderEtaDays) : null,
          issue,
          image: toAsset((v.image ?? p.images?.[0]) as ImageRef | undefined),
          art: artFor({ slug: p.slug, categoryPath, shadeHex: v.shade?.hex }),
        },
      },
    ];
  });
}

/** The bag priced right now. `lines` holds only what can be bought. */
export type PricedCart = {
  settings: CheckoutSettings;
  view: CartView;
  lines: ResolvedLine[];
  coupon: Extract<CouponCheck, { ok: true }> | null;
  /** The saved code no longer works, and why. */
  couponProblem: string | null;
  /** Automatic offers in use. */
  promos: PromoOutcome;
  /** Offers + coupon, taken off each line (never more than the line). */
  perLine: number[];
  couponCents: number;
  freeDelivery: boolean;
  /** The free gift, when there is one and it's in stock. */
  gift: ResolvedLine | null;
};

const NOT_WITH_OFFERS = "This code can’t be used together with the current offer, so it isn’t applied.";

export async function priceCart(cart: CartRecord | null, who: CouponIdentity): Promise<PricedCart> {
  const settings = await getCheckoutSettings();
  const all = await resolveLines(cart?.items ?? [], settings);
  const savedItems = (cart?.savedForLater ?? []).flatMap((s) =>
    s.product && s.variantId ? [{ product: s.product, variantId: s.variantId, qty: 1 }] : [],
  );
  const saved = await resolveLines(savedItems, settings);
  const lines = all.filter((l) => !l.view.issue);
  const priced = lines.map((l) => l.price);
  const subtotalCents = subtotalOf(priced);

  const promos = priced.length ? applyPromotions(await activePromotions(), priced) : { ...NO_PROMOS, perLine: [] };
  const check = cart?.couponCode && priced.length ? await checkCoupon(cart.couponCode, priced, who) : null;
  // Stacking: an offer that can't be combined, or a code that can't, wins over the other.
  const clash = !!check?.ok && (promos.exclusive || (!check.combinable && promos.discountCents > 0));
  const coupon = check?.ok && !clash ? check : null;
  const couponProblem = clash ? NOT_WITH_OFFERS : check && !check.ok ? check.message : null;

  const perLine = priced.map((l, i) =>
    Math.min(lineTotal(l), (promos.perLine[i] ?? 0) + (coupon?.outcome.perLine[i] ?? 0)),
  );
  const discountCents = perLine.reduce((a, b) => a + b, 0);
  const couponCents = coupon ? Math.max(0, discountCents - promos.discountCents) : 0;
  const freeDelivery = !!coupon?.outcome.freeDelivery || promos.freeDelivery;

  // Gift with purchase: added only while the gift itself is in stock.
  let gift: ResolvedLine | null = null;
  if (promos.gift) {
    const [g] = await resolveLines(
      [{ product: promos.gift.productId, variantId: promos.gift.variantId, qty: 1 }],
      settings,
    );
    if (g && !g.view.issue && !g.shortened) gift = g;
  }

  const notices = all.flatMap((l) => {
    const name = l.view.variant ? `${l.view.title} (${l.view.variant})` : l.view.title;
    if (l.view.issue === "sold_out") return [`${name} has just sold out, so it isn’t included in your total.`];
    if (l.view.issue) return [`${name} is no longer available, so it isn’t included in your total.`];
    return l.shortened ? [`Only ${l.view.qty} of ${name} left — we’ve updated your quantity.`] : [];
  });

  const giftWrap = !!cart?.giftWrap && settings.giftWrap.enabled;
  return {
    settings,
    lines,
    coupon,
    couponProblem,
    promos,
    perLine,
    couponCents,
    freeDelivery,
    gift,
    view: {
      lines: all.map((l) => l.view),
      saved: saved.map((l) => l.view),
      count: lines.reduce((n, l) => n + l.view.qty, 0),
      subtotalCents,
      discountCents,
      promotions: promos.applied
        .filter((a) => a.amountCents > 0)
        .map((a) => ({ label: a.label, amountCents: a.amountCents })),
      coupon: cart?.couponCode
        ? {
            code: cart.couponCode,
            label: coupon?.label ?? "",
            freeDelivery: coupon?.outcome.freeDelivery ?? false,
            amountCents: couponCents,
            problem: couponProblem,
          }
        : null,
      freeDelivery,
      gift: gift
        ? {
            title: gift.view.title,
            brandName: gift.view.brandName,
            variant: gift.view.variant,
            slug: gift.view.slug,
            image: gift.view.image,
            art: gift.view.art,
            label: promos.gift!.label,
          }
        : null,
      giftWrap,
      giftWrapFeeCents: settings.giftWrap.feeCents,
      giftWrapAvailable: settings.giftWrap.enabled,
      giftMessage: cart?.giftMessage ?? "",
      freeDeliveryThresholdCents: settings.freeThresholdCents,
      notices,
    },
  };
}

export async function getCartView(owner: CartOwner | null): Promise<CartView> {
  return (await priceCart(await findCart(owner), identityOf(owner))).view;
}

/* ───────────────────────────── delivery & payment ───────────────────────────── */

type Zone = DeliveryZoneDoc & { _id: Types.ObjectId };

export async function findZone(district: string): Promise<Zone | null> {
  await connectDb();
  return (await DeliveryZone.findOne({
    district: district as DeliveryZoneDoc["district"],
    active: true,
  }).lean()) as Zone | null;
}

export function deliveryOptions(priced: PricedCart, zone: Zone): Quote["delivery"] {
  const weight = priced.lines.reduce((n, l) => n + l.price.weightGrams * l.price.qty, 0);
  const goods = priced.view.subtotalCents - priced.view.discountCents;
  const threshold = priced.settings.freeThresholdCents;
  const free = priced.freeDelivery || (threshold > 0 && goods >= threshold);
  const rates = {
    baseCents: zone.standard?.baseCents ?? 0,
    baseWeightGrams: zone.standard?.baseWeightGrams ?? 1000,
    perExtraKgCents: zone.standard?.perExtraKgCents ?? 0,
    express: { available: !!zone.express?.available, surchargeCents: zone.express?.surchargeCents ?? 0 },
  };
  const eta: Record<DeliveryMethod, string> = {
    standard: zone.standard?.etaDays ?? "2–4 working days",
    express: zone.express?.etaDays ?? "Next working day",
  };
  return (["standard", "express"] as const).flatMap((method) => {
    const costCents = deliveryCost(rates, method, weight, free);
    return costCents == null ? [] : [{ method, costCents, eta: eta[method] }];
  });
}

export function totalsFor(priced: PricedCart, deliveryCents: number, payment: PaymentMethod | null) {
  return computeTotals({
    subtotalCents: priced.view.subtotalCents,
    discountCents: priced.view.discountCents,
    deliveryCents,
    giftWrapCents: priced.view.giftWrap ? priced.settings.giftWrap.feeCents : 0,
    codFeeCents: priced.settings.cod.feeCents,
    payment,
    vatPercent: priced.settings.tax.vatPercent,
    pricesIncludeVat: priced.settings.tax.pricesIncludeVat,
  });
}

/**
 * Which ways to pay are open for this order. A method that can't be used is either
 * left out (switched off) or listed with the reason (e.g. over the COD limit).
 */
export function paymentOptions(priced: PricedCart, zone: Zone | null, deliveryCents: number): Quote["payments"] {
  const { settings } = priced;
  const out: Quote["payments"] = [];
  if (settings.payhereEnabled) {
    out.push({
      method: "payhere",
      label: "Card or mobile wallet (PayHere)",
      note: "Visa, Mastercard, Amex, eZ Cash, Genie and more, on PayHere’s secure page.",
      available: true,
    });
  }
  if (settings.cod.enabled) {
    const limit = settings.cod.maxOrderCents;
    const total = totalsFor(priced, deliveryCents, "cod").totalCents;
    const preorder = priced.lines.some((l) => l.view.availability === "preorder");
    const reason = preorder
      ? "Not available for pre-order items."
      : zone && !zone.codAvailable
        ? `Not available in ${zone.district}.`
        : limit != null && total > limit
          ? `Available for orders up to ${formatCents(limit)}.`
          : null;
    out.push({
      method: "cod",
      label: "Cash on delivery",
      note:
        reason ??
        (settings.cod.feeCents
          ? `Pay the courier in cash. ${formatCents(settings.cod.feeCents)} fee.`
          : "Pay the courier in cash."),
      available: !reason,
    });
  }
  if (settings.bankTransfer.enabled) {
    out.push({
      method: "bank_transfer",
      label: "Bank transfer",
      note: "We’ll show our account details after you order, and pack it once your payment arrives.",
      available: true,
    });
  }
  return out;
}

export async function getQuote(
  owner: CartOwner | null,
  input: { district: string | null; delivery: DeliveryMethod; payment: PaymentMethod | null },
): Promise<Quote> {
  const priced = await priceCart(await findCart(owner), identityOf(owner));
  const zone = input.district ? await findZone(input.district) : null;
  const delivery = zone ? deliveryOptions(priced, zone) : [];
  const chosen = delivery.find((d) => d.method === input.delivery) ?? delivery[0];
  const payments = paymentOptions(priced, zone, chosen?.costCents ?? 0);
  const payment = payments.some((p) => p.method === input.payment && p.available) ? input.payment : null;
  return {
    cart: priced.view,
    delivery,
    payments,
    totals: chosen ? totalsFor(priced, chosen.costCents, payment) : null,
  };
}

/* ───────────────────────────── changing ───────────────────────────── */

const sameVariant = (id: string) => (i: { variantId?: Types.ObjectId | null }) => String(i.variantId) === id;

/** Load → change → save. If another tab saved first, reload and try again. */
async function mutate(owner: CartOwner, change: (cart: CartRecord) => Promise<void>): Promise<CartRecord> {
  await connectDb();
  for (let attempt = 0; ; attempt++) {
    const cart = (await findCart(owner)) ?? new Cart(ownerFilter(owner));
    await change(cart);
    if (!isUser(owner)) cart.expiresAt = new Date(Date.now() + GUEST_TTL);
    try {
      return await cart.save();
    } catch (err) {
      const e = err as { name?: string; code?: number };
      if (attempt >= 4 || (e.name !== "VersionError" && e.code !== 11000)) throw err;
    }
  }
}

/** The product and variant for an id, if it can be put in a bag right now. */
async function buyable(variantId: string) {
  const p = (await Product.findOne({ "variants._id": variantId, status: "active" })
    .select(PRODUCT_FIELDS)
    .lean()) as unknown as LeanProduct | null;
  const v = p?.variants.find((x) => String((x as LeanVariant)._id) === variantId) as LeanVariant | undefined;
  if (!p || !v?.active) throw new CartError("Sorry, that product isn’t available any more.");
  const max = p.availability === "preorder" ? MAX_QTY : Math.min(MAX_QTY, v.stock - v.reserved);
  if (max <= 0) throw new CartError("Sorry, that one has just sold out.");
  return { productId: p._id, variantId: v._id, max };
}

function putItem(
  cart: CartRecord,
  item: { productId: Types.ObjectId; variantId: Types.ObjectId; max: number },
  qty: number,
) {
  const line = cart.items.find(sameVariant(String(item.variantId)));
  if (line) line.qty = Math.min(item.max, line.qty + qty);
  else {
    if (cart.items.length >= MAX_LINES)
      throw new CartError("Your bag is full. Please check out or remove something first.");
    cart.items.push({ product: item.productId, variantId: item.variantId, qty: Math.min(item.max, qty) });
  }
}

const dropItem = (cart: CartRecord, id: string) =>
  cart.set(
    "items",
    cart.items.filter((i) => !sameVariant(id)(i)),
  );
const dropSaved = (cart: CartRecord, id: string) =>
  cart.set(
    "savedForLater",
    cart.savedForLater.filter((i) => !sameVariant(id)(i)),
  );

export async function applyCartOp(owner: CartOwner, op: CartOp): Promise<CartView> {
  await connectDb();
  const who = identityOf(owner);
  let notice: string | null = null;

  const cart = await mutate(owner, async (cart) => {
    notice = null;
    switch (op.op) {
      case "add": {
        const item = await buyable(op.variantId);
        const before = cart.items.find(sameVariant(op.variantId))?.qty ?? 0;
        putItem(cart, item, op.qty);
        dropSaved(cart, op.variantId);
        if (before + op.qty > item.max)
          notice =
            item.max === MAX_QTY
              ? `You can order up to ${MAX_QTY} of each product.`
              : `Only ${item.max} left in stock — that’s all of them in your bag.`;
        break;
      }
      case "set": {
        if (op.qty === 0) {
          dropItem(cart, op.variantId);
          break;
        }
        const line = cart.items.find(sameVariant(op.variantId));
        if (!line) throw new CartError("That item is no longer in your bag.");
        line.qty = Math.min(op.qty, (await buyable(op.variantId)).max);
        break;
      }
      case "save": {
        const line = cart.items.find(sameVariant(op.variantId));
        if (!line) break;
        if (!cart.savedForLater.some(sameVariant(op.variantId))) {
          if (cart.savedForLater.length >= MAX_LINES) throw new CartError("Your saved list is full.");
          cart.savedForLater.push({ product: line.product, variantId: line.variantId });
        }
        dropItem(cart, op.variantId);
        break;
      }
      case "restore":
        putItem(cart, await buyable(op.variantId), 1);
        dropSaved(cart, op.variantId);
        break;
      case "unsave":
        dropSaved(cart, op.variantId);
        break;
      case "coupon": {
        if (op.code === null) {
          cart.set("couponCode", undefined);
          break;
        }
        const settings = await getCheckoutSettings();
        const lines = (await resolveLines(cart.items, settings)).filter((l) => !l.view.issue).map((l) => l.price);
        if (!lines.length) throw new CartError("Add something to your bag first.");
        const check = await checkCoupon(op.code, lines, who);
        if (!check.ok) throw new CartError(check.message);
        cart.couponCode = check.code;
        break;
      }
      case "gift":
        cart.giftWrap = op.wrap;
        cart.giftMessage = op.wrap ? op.message : "";
        break;
      case "import":
        for (const line of op.items) {
          const p = await Product.findOne({ slug: line.slug, status: "active" }).select(PRODUCT_FIELDS).lean();
          const v = p?.variants.find((x) => (line.sku ? x.sku === line.sku : x.isDefault));
          if (!v) continue;
          try {
            putItem(cart, await buyable(String((v as unknown as LeanVariant)._id)), line.qty);
          } catch (err) {
            if (!(err instanceof CartError)) throw err; // sold out since: leave it behind
          }
        }
        break;
    }
  });

  const { view } = await priceCart(cart, who);
  return notice ? { ...view, notices: [notice, ...view.notices] } : view;
}

/** On sign-in: the guest bag joins the customer's saved bag, then the guest one is removed. */
export async function mergeGuestCart(guestId: string, userId: string): Promise<void> {
  const guest = await findCart({ guestId });
  if (!guest) return;
  if (guest.items.length || guest.savedForLater.length) {
    await mutate({ userId }, async (cart) => {
      for (const g of guest.items) {
        const line = cart.items.find(sameVariant(String(g.variantId)));
        // The larger of the two, not the sum: signing in twice must not double an order.
        if (line) line.qty = Math.max(line.qty, g.qty);
        else if (cart.items.length < MAX_LINES)
          cart.items.push({ product: g.product, variantId: g.variantId, qty: g.qty });
      }
      for (const s of guest.savedForLater) {
        const known = [...cart.items, ...cart.savedForLater].some(sameVariant(String(s.variantId)));
        if (!known && cart.savedForLater.length < MAX_LINES)
          cart.savedForLater.push({ product: s.product, variantId: s.variantId });
      }
      if (guest.couponCode) cart.couponCode = guest.couponCode;
      if (guest.giftWrap) {
        cart.giftWrap = true;
        cart.giftMessage = guest.giftMessage;
      }
    });
  }
  await Cart.deleteOne({ _id: guest._id });
}
