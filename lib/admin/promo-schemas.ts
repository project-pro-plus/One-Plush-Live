import { z } from "zod";
import {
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

/** Every offer is a sale: percent or rupees off the products it covers. */
export const promotionInput = z
  .strictObject({
    name: requiredText(100, "Give the offer a name"),
    active: z.boolean().default(true),
    startsAt: z.coerce.date("Choose when it starts"),
    endsAt: optionalDate.default(null),
    combinable: z.boolean().default(false),
    scope: scopeInput,
    discountType: z.enum(["percent", "fixed"]).default("percent"),
    /** Percent, or rupees off each item. */
    discountValue: z.coerce.number().min(0).max(100_000_000).default(0),
    discountMax: optionalRupees.default(null),
    minOrder: optionalRupees.default(null),
    banner: z
      .strictObject({
        title: text(100).default(""),
        buttonLabel: text(40).default(""),
        linkType: z.enum(["shop", "category", "product"]).default("shop"),
        linkId: z.union([objectId, z.literal("")]).default(""),
        image: mediaAsset.nullable().default(null),
      })
      .default({ title: "", buttonLabel: "", linkType: "shop", linkId: "", image: null }),
  })
  .superRefine((v, ctx) => {
    if (v.endsAt && v.endsAt <= v.startsAt)
      ctx.addIssue({ code: "custom", path: ["endsAt"], message: "Must be after the start" });
    if (v.discountValue <= 0) ctx.addIssue({ code: "custom", path: ["discountValue"], message: "Enter the discount" });
    if (v.discountType === "percent" && v.discountValue > 90)
      ctx.addIssue({ code: "custom", path: ["discountValue"], message: "At most 90%" });
    if (v.banner.linkType !== "shop" && !v.banner.linkId)
      ctx.addIssue({ code: "custom", path: ["banner", "linkId"], message: "Choose one, or pick “The shop”" });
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
