import "server-only";
import { trusted, type ClientSession, type Types } from "mongoose";
import { formatCents } from "@/lib/format";
import { applyCoupon, type CouponOutcome, type CouponRule, type PriceLine } from "@/lib/cart/pricing";
import { Coupon, CouponRedemption, type CouponDoc } from "@/models/Commerce";
import { Order } from "@/models/Order";

/** Who is asking. Email and phone are only known (and only checked) when the order is placed. */
export type CouponIdentity = { userId?: string | null; email?: string | null; phone?: string | null };

export type CouponCheck =
  | {
      ok: true;
      id: Types.ObjectId;
      code: string;
      label: string;
      /** Can be used together with automatic offers. */
      combinable: boolean;
      outcome: Extract<CouponOutcome, { ok: true }>;
    }
  | { ok: false; message: string };

const NOT_VALID = "That code isn’t valid or has expired.";
const ids = (v: readonly unknown[] | null | undefined) => (v ?? []).map(String);

export function toRule(c: CouponDoc): CouponRule {
  const s = c.scope;
  return {
    type: c.type,
    value: c.value ?? 0,
    minOrderCents: c.minOrderCents ?? 0,
    maxDiscountCents: c.maxDiscountCents ?? null,
    scope: {
      allProducts: s?.allProducts ?? true,
      products: ids(s?.products),
      brands: ids(s?.brands),
      categories: ids(s?.categories),
      excludeProducts: ids(s?.excludeProducts),
      excludeBrands: ids(s?.excludeBrands),
      excludeCategories: ids(s?.excludeCategories),
      excludeSaleItems: s?.excludeSaleItems ?? false,
    },
  };
}

function label(c: CouponDoc): string {
  if (c.description) return c.description;
  if (c.type === "percent") return `${c.value}% off`;
  if (c.type === "fixed") return `${formatCents(c.value ?? 0)} off`;
  return "Free delivery";
}

/** Orders that count as "has ordered before" / "has used this code". */
const realOrder = () => trusted({ $nin: ["cancelled" as const, "failed" as const] });

export async function checkCoupon(
  code: string,
  lines: PriceLine[],
  who: CouponIdentity,
  opts: {
    now?: Date;
    session?: ClientSession;
    /** Only the customer rules (already-used, first order) — used again inside the order transaction. */
    skipBag?: boolean;
  } = {},
): Promise<CouponCheck> {
  const now = opts.now ?? new Date();
  const session = opts.session ?? null;
  const c = await Coupon.findOne({ code }).session(session).lean();
  // One answer for unknown, switched-off, future and expired codes: guessing teaches nothing.
  if (!c || !c.active || (c.startsAt && c.startsAt > now) || (c.endsAt && c.endsAt <= now))
    return { ok: false, message: NOT_VALID };
  if (!opts.skipBag && c.usageLimit != null && c.usedCount >= c.usageLimit)
    return { ok: false, message: "This code has been fully claimed." };
  if (c.registeredOnly && !who.userId)
    return { ok: false, message: "This code is for members. Sign in or create an account to use it." };

  const customer: Record<string, unknown>[] = [];
  if (who.userId) customer.push({ user: who.userId });
  if (who.email) customer.push({ email: who.email });
  if (customer.length && c.usageLimitPerCustomer) {
    const used = await CouponRedemption.countDocuments({ coupon: c._id, $or: customer }).session(session);
    if (used >= c.usageLimitPerCustomer) return { ok: false, message: "You’ve already used this code." };
  }
  if (c.firstOrderOnly) {
    const before: Record<string, unknown>[] = [];
    if (who.userId) before.push({ user: who.userId });
    if (who.email) before.push({ "customer.email": who.email });
    if (who.phone) before.push({ "customer.phone": who.phone });
    if (before.length && (await Order.exists({ status: realOrder(), $or: before }).session(session)))
      return { ok: false, message: "This code is for first orders only." };
  }

  if (opts.skipBag)
    return {
      ok: true,
      id: c._id,
      code: c.code,
      label: label(c),
      combinable: !!c.combinable,
      outcome: { ok: true, discountCents: 0, freeDelivery: false, perLine: [] },
    };
  const outcome = applyCoupon(toRule(c), lines);
  if (!outcome.ok) {
    return {
      ok: false,
      message:
        outcome.reason === "min_order"
          ? `Add ${formatCents(outcome.shortByCents ?? 0)} more to use ${c.code}.`
          : `${c.code} doesn’t apply to anything in your bag.`,
    };
  }
  return { ok: true, id: c._id, code: c.code, label: label(c), combinable: !!c.combinable, outcome };
}
