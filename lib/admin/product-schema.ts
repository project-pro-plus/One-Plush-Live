import { z } from "zod";
import {
  int,
  mediaAsset,
  objectId,
  optionalRupees,
  requiredText,
  rupees,
  seoInput,
  slugField,
  text,
} from "@/lib/admin/fields";
import { COLOR_KEY } from "@/lib/catalog/variant-types";
import { VIDEO_KEY } from "@/lib/media/video";

/** Product form (client-safe). Prices are typed in rupees and stored in cents. */
const optionalInt = (min: number, max: number) =>
  z.preprocess((v) => (v === "" || v == null ? null : v), int(min, max).nullable());
const price = rupees.refine((c) => c > 0, "Enter a price");
const optionalPrice = z.preprocess((v) => (v === "" || v == null ? null : v), price.nullable());
const hexField = z
  .string()
  .trim()
  .regex(/^(#[0-9a-fA-F]{6})?$/, "Use a color like #b4545a")
  .default("");

export const variantInput = z.strictObject({
  id: objectId.nullable().default(null),
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9][A-Z0-9._-]{1,39}$/, "Letters, numbers, - . _ (2–40)"),
  name: text(80).default(""),
  /** Empty price and sale price are inherited from the product. */
  price: optionalPrice.default(null),
  sale: optionalPrice.default(null),
  /** Variant type key → value. */
  options: z.record(slugField, text(60)).default({}),
  colorHex: hexField,
  cost: optionalRupees.default(null),
  stock: int(0, 1_000_000),
  image: mediaAsset.nullable().default(null),
  isDefault: z.boolean().default(false),
  active: z.boolean().default(true),
});

export const productInput = z
  .strictObject({
    title: requiredText(160, "Enter the product name"),
    slug: slugField,
    brand: objectId,
    categories: z.array(objectId).min(1, "Choose at least one category").max(10),
    tags: z
      .array(text(40).pipe(z.string().min(1)))
      .max(30)
      .default([]),
    shortDescription: text(300).default(""),
    description: z.string().max(40_000).default(""),
    howToUse: z.string().max(10_000).default(""),
    ingredients: text(10_000).default(""),
    benefits: z
      .array(text(200).pipe(z.string().min(1)))
      .max(12)
      .default([]),
    images: z.array(mediaAsset).max(12).default([]),
    /** Key of an uploaded video (lib/media/video.ts). */
    videoUrl: z
      .string()
      .refine((v) => v === "" || VIDEO_KEY.test(v), "Upload the video again")
      .default(""),
    price,
    sale: optionalPrice.default(null),
    variantTypes: z
      .array(slugField)
      .max(5, "Choose up to 5")
      .refine((v) => new Set(v).size === v.length, "Each type can be used once")
      .default([]),
    variants: z
      .array(variantInput)
      .min(1, "Add at least one variant")
      .max(60)
      .refine((v) => new Set(v.map((x) => x.sku)).size === v.length, "Each variant needs its own SKU"),
    availability: z.enum(["ready", "preorder"]),
    preOrderEtaDays: optionalInt(1, 120).default(null),
    filterValues: z
      .array(
        z
          .string()
          .max(170)
          .regex(/^[a-z0-9-]+:[a-z0-9-]+$/),
      )
      .max(200)
      .default([]),
    flags: z
      .strictObject({ featured: z.boolean(), bestSeller: z.boolean(), newArrival: z.boolean() })
      .default({ featured: false, bestSeller: false, newArrival: false }),
    status: z.enum(["draft", "active", "archived"]),
    seo: seoInput.default({ title: "", description: "", noindex: false }),
  })
  .refine((p) => p.variants.some((v) => v.active), {
    path: ["variants"],
    message: "Keep at least one variant on sale",
  })
  .superRefine((p, ctx) => {
    const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: "custom", path, message });
    const lower = "Must be lower than the price";
    if (p.sale != null && p.sale >= p.price) issue(["sale"], lower);
    const seen = new Set<string>();
    p.variants.forEach((v, i) => {
      if (v.sale != null && v.sale >= (v.price ?? p.price)) issue(["variants", i, "sale"], lower);
      const values = p.variantTypes.map((key) => v.options[key] ?? "");
      p.variantTypes.forEach((key, k) => {
        const at = ["variants", i, "options", key];
        if (key === COLOR_KEY && v.colorHex && !values[k]) issue(at, "Give the color a name");
        else if (v.active && !values[k]) issue(at, "Choose or type a value");
        else if (key !== COLOR_KEY && values[k].length > 30) issue(at, "Use 30 characters at most");
      });
      if (!v.active || values.some((x) => !x)) return;
      const choice = JSON.stringify(values).toLowerCase();
      if (seen.has(choice)) {
        if (p.variantTypes.length)
          issue(["variants", i, "options", p.variantTypes[0]], "Another variant has the same choices");
        else issue(["variantTypes"], "Choose what the variants differ in");
      }
      seen.add(choice);
    });
  });

export type ProductInput = z.input<typeof productInput>;
export type VariantInput = z.input<typeof variantInput>;

export const bulkInput = z.strictObject({
  ids: z.array(objectId).min(1, "Select some products").max(500),
  op: z.discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("status"), status: z.enum(["draft", "active", "archived"]) }),
    z.strictObject({
      kind: z.literal("flag"),
      flag: z.enum(["featured", "bestSeller", "newArrival"]),
      on: z.boolean(),
    }),
    /** Every price × (1 + percent/100), rounded to the rupee. −20 = 20% cheaper. */
    z.strictObject({ kind: z.literal("price"), percent: z.coerce.number().min(-90).max(500) }),
    z.strictObject({ kind: z.literal("compareAt"), mode: z.enum(["keep_current_as_was", "clear"]) }),
  ]),
});

/** Products to delete for good. */
export const purgeInput = z.strictObject({
  ids: z.array(objectId).min(1, "Select some products").max(500),
});
