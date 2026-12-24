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

/** Product form (client-safe). Prices are typed in rupees and stored in cents. */
const optionalInt = (min: number, max: number) =>
  z.preprocess((v) => (v === "" || v == null ? null : v), int(min, max).nullable());
const slugList = z.array(slugField).max(20).default([]);

export const variantInput = z.strictObject({
  id: objectId.nullable().default(null),
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9][A-Z0-9._-]{1,39}$/, "Letters, numbers, - . _ (2–40)"),
  barcode: text(32).default(""),
  name: text(80).default(""),
  shadeName: text(60).default(""),
  shadeHex: z
    .string()
    .trim()
    .regex(/^(#[0-9a-fA-F]{6})?$/, "Use a colour like #b4545a")
    .default(""),
  shadeFamily: text(30).default(""),
  size: text(30).default(""),
  price: rupees,
  compareAt: optionalRupees.default(null),
  cost: optionalRupees.default(null),
  stock: int(0, 1_000_000),
  lowStockThreshold: int(0, 10_000).default(3),
  weightGrams: optionalInt(0, 100_000).default(null),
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
    videoUrl: text(500).default(""),
    variants: z
      .array(variantInput)
      .min(1, "Add at least one variant")
      .max(60)
      .refine((v) => new Set(v.map((x) => x.sku)).size === v.length, "Each variant needs its own SKU"),
    availability: z.enum(["ready", "preorder"]),
    preOrderEtaDays: optionalInt(1, 120).default(null),
    attributes: z
      .strictObject({ skinTypes: slugList, concerns: slugList, finish: slugList, preferences: slugList })
      .default({ skinTypes: [], concerns: [], finish: [], preferences: [] }),
    flags: z
      .strictObject({ featured: z.boolean(), bestSeller: z.boolean(), newArrival: z.boolean() })
      .default({ featured: false, bestSeller: false, newArrival: false }),
    status: z.enum(["draft", "active", "archived"]),
    seo: seoInput.default({ title: "", description: "", noindex: false }),
  })
  .refine((p) => p.variants.some((v) => v.active), {
    path: ["variants"],
    message: "Keep at least one variant on sale",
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
