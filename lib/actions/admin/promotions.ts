"use server";

import { updateTag } from "next/cache";
import { Types } from "mongoose";
import { fail, guarded, parse, snapshot } from "@/lib/admin/action";
import { couponInput, promotionInput } from "@/lib/admin/promo-schemas";
import type { AdminResult } from "@/lib/admin/types";
import { objectId, toImageRef } from "@/lib/admin/fields";
import { TAGS } from "@/lib/catalog/tags";
import { Coupon, CouponRedemption, Promotion } from "@/models/Commerce";
import { Order } from "@/models/Order";
import { Product } from "@/models/Product";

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
    let gift: { thresholdCents: number; product: Types.ObjectId; variantId: Types.ObjectId } | undefined;
    if (d.kind === "gift_with_purchase") {
      const p = await Product.findOne({ "variants._id": d.giftVariantId }).select("_id").lean();
      if (!p) return fail("That gift product no longer exists.", { giftVariantId: "Choose the gift again" });
      gift = { thresholdCents: d.giftThreshold, product: p._id, variantId: new Types.ObjectId(d.giftVariantId) };
    }
    const doc = {
      name: d.name,
      kind: d.kind,
      active: d.active,
      startsAt: d.startsAt,
      endsAt: d.endsAt ?? undefined,
      priority: d.priority,
      combinable: d.combinable,
      scope: scopeDoc(d.scope),
      discount:
        d.kind === "sale" || d.kind === "flash_sale"
          ? {
              type: d.discountType,
              value: d.discountType === "fixed" ? Math.round(d.discountValue * 100) : d.discountValue,
              maxCents: d.discountMax ?? undefined,
            }
          : undefined,
      buyXGetY:
        d.kind === "buy_x_get_y" ? { buyQty: d.buyQty, getQty: d.getQty, getPercentOff: d.getPercentOff } : undefined,
      gift,
      tiers:
        d.kind === "tiered"
          ? d.tiers
              .map((t) => ({ minSubtotalCents: t.min, percent: t.percent }))
              .sort((a, b) => a.minSubtotalCents - b.minSubtotalCents)
          : [],
      freeDeliveryMinCents: d.kind === "free_delivery" ? (d.freeDeliveryMin ?? 0) : undefined,
      showCountdown: d.showCountdown,
      banner: {
        title: d.banner.title,
        subtitle: d.banner.subtitle,
        href: d.banner.href,
        image: toImageRef(d.banner.image),
      },
    };
    const before = id ? await Promotion.findById(id).lean() : null;
    if (id && !before) return fail("That offer no longer exists.");
    const saved = id
      ? await Promotion.findByIdAndUpdate(
          id,
          { $set: doc, ...(doc.endsAt ? {} : { $unset: { endsAt: 1 } }) },
          { returnDocument: "after", runValidators: true },
        )
      : await Promotion.create(doc);
    refresh();
    await log(
      id ? "promotion.update" : "promotion.create",
      { type: "promotion", id: String(saved!._id), label: d.name },
      { before: snapshot(before), after: snapshot(doc) },
    );
    return { ok: true, message: "Offer saved.", data: { id: String(saved!._id) } };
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
