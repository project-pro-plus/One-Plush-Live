import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { imageRefSchema, seoSchema, toJSONOptions } from "@/models/_shared";

const slug = {
  type: String,
  required: true,
  lowercase: true,
  trim: true,
  maxlength: 80,
  match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
};

/* ───────────────────────────── Brand ───────────────────────────── */
const brandSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    slug: { ...slug, unique: true },
    origin: { type: String, maxlength: 60 }, // e.g. "Seoul"
    country: { type: String, maxlength: 60 },
    description: { type: String, maxlength: 5000 }, // sanitised HTML
    logo: imageRefSchema, // slot: brand-logo
    banner: imageRefSchema, // slot: brand-banner (21:9)
    featured: { type: Boolean, default: false },
    position: { type: Number, default: 0 },
    active: { type: Boolean, default: true, index: true },
    seo: seoSchema,
  },
  { timestamps: true, toJSON: toJSONOptions },
);
brandSchema.index({ featured: -1, position: 1 });

export type BrandDoc = InferSchemaType<typeof brandSchema>;
export const Brand = (models.Brand as Model<BrandDoc>) || model<BrandDoc>("Brand", brandSchema);

/* ───────────────────────────── Category (tree) ───────────────────────────── */
/**
 * Materialised path: `path` = "skincare/serums" (unique, used in /c/skincare/serums);
 * `ancestors` lets breadcrumbs render without extra queries.
 */
const categorySchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    slug,
    parent: { type: Schema.Types.ObjectId, ref: "Category", default: null, index: true },
    path: { type: String, required: true, unique: true, maxlength: 250 },
    ancestors: [{ _id: { type: Schema.Types.ObjectId, ref: "Category" }, name: String, slug: String, path: String }],
    level: { type: Number, default: 0, min: 0, max: 4 },
    position: { type: Number, default: 0 },
    description: { type: String, maxlength: 2000 },
    image: imageRefSchema, // slot: category-tile (3:4)
    banner: imageRefSchema, // slot: category-banner (21:9)
    active: { type: Boolean, default: true, index: true },
    showInMenu: { type: Boolean, default: true },
    seo: seoSchema,
  },
  { timestamps: true, toJSON: toJSONOptions },
);
categorySchema.index({ parent: 1, slug: 1 }, { unique: true });
categorySchema.index({ parent: 1, position: 1 });

export type CategoryDoc = InferSchemaType<typeof categorySchema>;
export const Category = (models.Category as Model<CategoryDoc>) || model<CategoryDoc>("Category", categorySchema);

/* ───────────────────────────── Attribute ───────────────────────────── */
/**
 * filter  — facets shoppers filter listings by (skin type, concern, finish, preference).
 * variant — what product variants can differ in (color, size (ml), scent …), with ready-made values.
 */
const attributeSchema = new Schema(
  {
    key: { ...slug, unique: true }, // "skin-type"
    name: { type: String, required: true, maxlength: 60 },
    kind: { type: String, enum: ["filter", "variant"], default: "filter" },
    unit: { type: String, trim: true, maxlength: 10 }, // variant types only: "ml" turns "50" into "50 ml"
    values: [
      {
        _id: false,
        value: { ...slug },
        label: { type: String, required: true, maxlength: 60 },
        hex: { type: String, match: /^#[0-9a-fA-F]{6}$/ }, // colors only
      },
    ],
    position: { type: Number, default: 0 },
  },
  { timestamps: true, toJSON: toJSONOptions },
);
export type AttributeDoc = InferSchemaType<typeof attributeSchema>;
export const Attribute = (models.Attribute as Model<AttributeDoc>) || model<AttributeDoc>("Attribute", attributeSchema);

/* ───────────────────────────── Collection ───────────────────────────── */
/** Hand-picked product sets ("The Festive Edit", "K-Beauty"). */
const collectionSchema = new Schema(
  {
    name: { type: String, required: true, maxlength: 80 },
    slug: { ...slug, unique: true },
    description: { type: String, maxlength: 2000 },
    products: [{ type: Schema.Types.ObjectId, ref: "Product" }],
    banner: imageRefSchema,
    active: { type: Boolean, default: true },
    seo: seoSchema,
  },
  { timestamps: true, toJSON: toJSONOptions },
);
export type CollectionDoc = InferSchemaType<typeof collectionSchema>;
export const ProductCollection =
  (models.ProductCollection as Model<CollectionDoc>) || model<CollectionDoc>("ProductCollection", collectionSchema);
