"use server";

import { updateTag } from "next/cache";
import { Types } from "mongoose";
import { fail, guarded, parse, snapshot } from "@/lib/admin/action";
import { couponInput, promotionInput } from "@/lib/admin/promo-schemas";
import type { AdminResult } from "@/lib/admin/types";
import { objectId, toImageRef } from "@/lib/admin/fields";
import { TAGS } from "@/lib/catalog/tags";
import { Coupon, CouponRedemption, Promotion, PROMOTION_ORDER } from "@/models/Commerce";
import { Order } from "@/models/Order";

const oid = (ids: string[]) => ids.map((i) => new Types.ObjectId(i));
const scopeDoc = (s: ReturnType<typeof promotionInput.parse>["scope"]) => ({
  allProducts: s.allProducts,
  products: oid(s.products),
  brands: oid(s.brands),
  categories: oid(s.categories),
  excludeProducts: oid(s.excludeProducts),
  excludeBrands: oid(s.excludeBrands),
  excludeCategories: oid(s.excludeCategories),
  excludeSaleItems: s.excludeSaleItems,
});

/** Offers change prices on product pages: refresh them along with the offer list. */
const refresh = () => updateTag(TAGS.promotions);

export async function savePromotionAction(id: string | null, input: unknown): Promise<AdminResult<{ id: string }>> {
  return guarded("promotions:edit", async ({ log }) => {
    if (id) parse(objectId, id);
    const d = parse(promotionInput, input);
    const shop = d.banner.linkType === "shop";
    // Every offer is a sale now: saving an older offer of another type turns it into one.
    const doc = {
      name: d.name,
      kind: "sale" as const,
      active: d.active,
      startsAt: d.startsAt,
      endsAt: d.endsAt ?? undefined,
      combinable: d.combinable,
      scope: scopeDoc(d.scope),
      discount: {
        type: d.discountType,
        value: d.discountType === "fixed" ? Math.round(d.discountValue * 100) : d.discountValue,
        maxCents: d.discountMax ?? undefined,
      },
      minOrderCents: d.minOrder ?? undefined,
      tiers: [],
      banner: {
        title: d.banner.title,
        buttonLabel: d.banner.buttonLabel,
        linkType: d.banner.linkType,
        linkId: shop ? undefined : new Types.ObjectId(d.banner.linkId),
        image: toImageRef(d.banner.image),
      },
    };
    // Clears what an older offer may still hold (other offer types, the countdown switch).
    const unset: Record<string, 1> = {
      buyXGetY: 1,
      gift: 1,
      freeDeliveryMinCents: 1,
      showCountdown: 1,
      ...(doc.endsAt ? {} : { endsAt: 1 }),
      ...(doc.minOrderCents == null ? { minOrderCents: 1 } : {}),
    };
    const before = id ? await Promotion.findById(id).lean() : null;
    if (id && !before) return fail("That offer no longer exists.");
    const saved = id
      ? await Promotion.findByIdAndUpdate(
          id,
          { $set: doc, $unset: unset },
          { returnDocument: "after", runValidators: true },
        )
      : await Promotion.create({ ...doc, priority: await topPriority() }); // new offers go to the top of the list
    refresh();
    await log(
      id ? "promotion.update" : "promotion.create",
      { type: "promotion", id: String(saved!._id), label: d.name },
      { before: snapshot(before), after: snapshot(doc) },
    );
    return { ok: true, message: "Offer saved.", data: { id: String(saved!._id) } };
  });
}

/** One above the highest priority in use: the top of Admin → Offers. */
async function topPriority() {
  const top = await Promotion.findOne().sort({ priority: -1 }).select("priority").lean();
  return (top?.priority ?? 0) + 1;
}

/**
 * Moves an offer one place up or down in Admin → Offers. The list order is the priority:
 * the offer higher up wins on any item both cover. Renumbers the whole list so ties disappear.
 */
export async function movePromotionAction(id: string, direction: "up" | "down"): Promise<AdminResult> {
  return guarded("promotions:edit", async ({ log }) => {
    parse(objectId, id);
    const list = await Promotion.find().sort(PROMOTION_ORDER).select("_id name").lean();
    const i = list.findIndex((p) => String(p._id) === id);
    if (i < 0) return fail("That offer no longer exists.");
    const j = direction === "up" ? i - 1 : i + 1;
    if (j < 0 || j >= list.length) return { ok: true, message: "Already at the " + (j < 0 ? "top." : "bottom.") };
    [list[i], list[j]] = [list[j], list[i]];
    await Promotion.bulkWrite(
      list.map((p, k) => ({ updateOne: { filter: { _id: p._id }, update: { $set: { priority: list.length - k } } } })),
    );
    refresh();
    await log("promotion.move", { type: "promotion", id, label: list[j].name }, { after: { direction } });
    return { ok: true, message: "Order saved." };
  });
}

export async function deletePromotionAction(id: string): Promise<AdminResult> {
  return guarded("promotions:edit", async ({ log }) => {
    parse(objectId, id);
    const p = await Promotion.findById(id).lean();
    if (!p) return fail("That offer no longer exists.");
    // Orders keep a link to the offers they used: switch those off instead, so reports stay right.
    if (await Order.exists({ "discounts.promotion": new Types.ObjectId(id) })) {
      await Promotion.updateOne({ _id: id }, { $set: { active: false } });
      refresh();
      await log("promotion.deactivate", { type: "promotion", id, label: p.name });
      return { ok: true, message: "This offer was used in orders, so it was switched off instead of deleted." };
    }
    await Promotion.deleteOne({ _id: id });
    refresh();
    await log("promotion.delete", { type: "promotion", id, label: p.name }, { before: snapshot(p) });
    return { ok: true, message: "Offer deleted." };
  });
}

export async function saveCouponAction(id: string | null, input: unknown): Promise<AdminResult<{ id: string }>> {
  return guarded("promotions:edit", async ({ log }) => {
    if (id) parse(objectId, id);
    const d = parse(couponInput, input);
    const doc = {
      code: d.code,
      description: d.description || undefined,
      type: d.type,
      value: d.type === "fixed" ? Math.round(d.value * 100) : d.type === "percent" ? d.value : 0,
      minOrderCents: d.minOrder,
      maxDiscountCents: d.maxDiscount ?? undefined,
      usageLimit: d.usageLimit ?? undefined,
      usageLimitPerCustomer: d.usageLimitPerCustomer,
      firstOrderOnly: d.firstOrderOnly,
      registeredOnly: d.registeredOnly,
      startsAt: d.startsAt ?? undefined,
      endsAt: d.endsAt ?? undefined,
      scope: scopeDoc(d.scope),
      combinable: d.combinable,
      active: d.active,
    };
    const before = id ? await Coupon.findById(id).lean() : null;
    if (id && !before) return fail("That code no longer exists.");
    const unset = Object.fromEntries(
      Object.entries(doc)
        .filter(([, v]) => v === undefined)
        .map(([k]) => [k, 1]),
    );
    const set = Object.fromEntries(Object.entries(doc).filter(([, v]) => v !== undefined));
    const saved = id
      ? await Coupon.findByIdAndUpdate(
          id,
          { $set: set, ...(Object.keys(unset).length ? { $unset: unset } : {}) },
          { returnDocument: "after", runValidators: true },
        )
      : await Coupon.create(set);
    await log(
      id ? "coupon.update" : "coupon.create",
      { type: "coupon", id: String(saved!._id), label: d.code },
      { before: snapshot(before), after: snapshot(set) },
    );
    return { ok: true, message: "Code saved.", data: { id: String(saved!._id) } };
  });
}

export async function deleteCouponAction(id: string): Promise<AdminResult> {
  return guarded("promotions:edit", async ({ log }) => {
    parse(objectId, id);
    const c = await Coupon.findById(id).lean();
    if (!c) return fail("That code no longer exists.");
    if (await CouponRedemption.exists({ coupon: c._id })) {
      await Coupon.updateOne({ _id: id }, { $set: { active: false } });
      await log("coupon.deactivate", { type: "coupon", id, label: c.code });
      return { ok: true, message: "This code was used in orders, so it was switched off instead of deleted." };
    }
    await Coupon.deleteOne({ _id: id });
    await log("coupon.delete", { type: "coupon", id, label: c.code }, { before: snapshot(c) });
    return { ok: true, message: "Code deleted." };
  });
}
