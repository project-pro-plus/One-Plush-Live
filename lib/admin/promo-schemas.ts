import { z } from "zod";
import {
  href,
  int,
  mediaAsset,
  objectId,
  optionalDate,
  optionalRupees,
  requiredText,
  rupees,
  text,
} from "@/lib/admin/fields";

/** Promotions & coupons forms (client-safe; checked again on the server). */
const idList = z.array(objectId).max(500).default([]);

export const scopeInput = z.strictObject({
  allProducts: z.boolean().default(true),
  products: idList,
  brands: idList,
  categories: idList,
  excludeProducts: idList,
  excludeBrands: idList,
  excludeCategories: idList,
  excludeSaleItems: z.boolean().default(false),
});
export type ScopeInput = z.input<typeof scopeInput>;

const percent = z.coerce.number("Enter a number").min(1, "At least 1%").max(100, "At most 100%");

export const PROMO_KINDS = {
  sale: "Sale (price off products)",
  flash_sale: "Flash sale (with countdown)",
  tiered: "Spend & save (tiers)",
  buy_x_get_y: "Buy X, get Y",
  gift_with_purchase: "Free gift over a spend",
  free_delivery: "Free delivery",
} as const;

export const promotionInput = z
  .strictObject({
    name: requiredText(100, "Give the offer a name"),
    kind: z.enum(Object.keys(PROMO_KINDS) as [keyof typeof PROMO_KINDS, ...(keyof typeof PROMO_KINDS)[]]),
    active: z.boolean().default(true),
    startsAt: z.coerce.date("Choose when it starts"),
    endsAt: optionalDate.default(null),
    priority: int(0, 100).default(0),
    combinable: z.boolean().default(false),
    scope: scopeInput,
    discountType: z.enum(["percent", "fixed"]).default("percent"),
    /** Percent, or rupees off each item. */
    discountValue: z.coerce.number().min(0).max(100_000_000).default(0),
    discountMax: optionalRupees.default(null),
    buyQty: int(1, 20).default(2),
    getQty: int(1, 20).default(1),
    getPercentOff: int(1, 100).default(100),
    giftThreshold: rupees.default(0),
    giftVariantId: z.union([objectId, z.literal("")]).default(""),
    tiers: z
      .array(z.strictObject({ min: rupees, percent }))
      .max(6)
      .default([]),
    freeDeliveryMin: optionalRupees.default(null),
    showCountdown: z.boolean().default(false),
    banner: z
      .strictObject({
        title: text(100).default(""),
        subtitle: text(160).default(""),
        href: href.default(""),
        image: mediaAsset.nullable().default(null),
      })
      .default({ title: "", subtitle: "", href: "", image: null }),
  })
  .superRefine((v, ctx) => {
    if (v.endsAt && v.endsAt <= v.startsAt)
      ctx.addIssue({ code: "custom", path: ["endsAt"], message: "Must be after the start" });
    if (v.kind === "flash_sale" && !v.endsAt)
      ctx.addIssue({ code: "custom", path: ["endsAt"], message: "A flash sale needs an end time" });
    if (v.kind === "sale" || v.kind === "flash_sale") {
      if (v.discountValue <= 0)
        ctx.addIssue({ code: "custom", path: ["discountValue"], message: "Enter the discount" });
      if (v.discountType === "percent" && v.discountValue > 90)
        ctx.addIssue({ code: "custom", path: ["discountValue"], message: "At most 90%" });
    }
    if (v.kind === "tiered" && !v.tiers.length)
      ctx.addIssue({ code: "custom", path: ["tiers"], message: "Add at least one tier" });
    if (v.kind === "gift_with_purchase" && !v.giftVariantId)
      ctx.addIssue({ code: "custom", path: ["giftVariantId"], message: "Choose the gift" });
  });
export type PromotionInput = z.input<typeof promotionInput>;

export const couponInput = z
  .strictObject({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9_-]{3,40}$/, "3–40 letters, numbers, - or _"),
    description: text(200).default(""),
    type: z.enum(["percent", "fixed", "free_delivery"]),
    /** Percent, or rupees for a fixed amount. */
    value: z.coerce.number().min(0).max(100_000_000).default(0),
    minOrder: rupees.default(0),
    maxDiscount: optionalRupees.default(null),
    usageLimit: z.preprocess((v) => (v === "" || v == null ? null : v), int(1, 1_000_000).nullable()).default(null),
    usageLimitPerCustomer: int(1, 100).default(1),
    firstOrderOnly: z.boolean().default(false),
    registeredOnly: z.boolean().default(false),
    startsAt: optionalDate.default(null),
    endsAt: optionalDate.default(null),
    scope: scopeInput,
    combinable: z.boolean().default(false),
    active: z.boolean().default(true),
  })
  .superRefine((v, ctx) => {
    if (v.type === "percent" && (v.value < 1 || v.value > 100))
      ctx.addIssue({ code: "custom", path: ["value"], message: "Between 1 and 100%" });
    if (v.type === "fixed" && v.value <= 0)
      ctx.addIssue({ code: "custom", path: ["value"], message: "Enter the amount" });
    if (v.startsAt && v.endsAt && v.endsAt <= v.startsAt)
      ctx.addIssue({ code: "custom", path: ["endsAt"], message: "Must be after the start" });
  });
export type CouponInput = z.input<typeof couponInput>;
