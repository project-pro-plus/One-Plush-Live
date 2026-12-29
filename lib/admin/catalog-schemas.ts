import { z } from "zod";
import { int, mediaAsset, objectId, requiredText, seoInput, slugField, text } from "@/lib/admin/fields";

/** Catalogue forms (client-safe). */
export const brandInput = z.strictObject({
  name: requiredText(80, "Enter the brand name"),
  slug: slugField,
  origin: text(60).default(""),
  country: text(60).default(""),
  description: z.string().max(20000).default(""),
  logo: mediaAsset.nullable().default(null),
  banner: mediaAsset.nullable().default(null),
  featured: z.boolean().default(false),
  position: int(0, 9999).default(0),
  active: z.boolean().default(true),
  seo: seoInput.default({ title: "", description: "", noindex: false }),
});
export type BrandInput = z.output<typeof brandInput>;

export const categoryInput = z.strictObject({
  name: requiredText(80, "Enter the category name"),
  slug: slugField,
  parent: objectId.nullable().default(null),
  position: int(0, 9999).default(0),
  description: text(2000).default(""),
  image: mediaAsset.nullable().default(null),
  banner: mediaAsset.nullable().default(null),
  active: z.boolean().default(true),
  showInMenu: z.boolean().default(true),
  seo: seoInput.default({ title: "", description: "", noindex: false }),
});
export type CategoryInput = z.output<typeof categoryInput>;

export const attributeInput = z.strictObject({
  kind: z.enum(["filter", "variant"]),
  key: slugField,
  name: requiredText(60, "Enter a name"),
  /** Variant types only: added to a value typed as a plain number. */
  unit: text(10).default(""),
  values: z
    .array(
      z.strictObject({
        value: slugField,
        label: requiredText(60),
        hex: z
          .string()
          .regex(/^#[0-9a-fA-F]{6}$/, "Use a color like #b4545a")
          .optional(),
      }),
    )
    .max(200)
    .refine((v) => new Set(v.map((x) => x.value)).size === v.length, "Each value must be different")
    .refine((v) => new Set(v.map((x) => x.label.toLowerCase())).size === v.length, "Two values have the same name"),
  position: int(0, 9999).default(0),
});
export type AttributeInput = z.output<typeof attributeInput>;

export const collectionInput = z.strictObject({
  name: requiredText(80, "Enter a name"),
  slug: slugField,
  description: text(2000).default(""),
  products: z.array(slugField).max(200).default([]),
  banner: mediaAsset.nullable().default(null),
  active: z.boolean().default(true),
  seo: seoInput.default({ title: "", description: "", noindex: false }),
});
export type CollectionInput = z.output<typeof collectionInput>;
