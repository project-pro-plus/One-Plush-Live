import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { cents, imageRefSchema, seoSchema, toJSONOptions } from "@/models/_shared";

/**
 * A sellable variant (color / size). Every product has at least one variant —
 * a product without options has a single default variant. Stock lives here.
 */
const variantSchema = new Schema(
  {
    sku: { type: String, required: true, trim: true, uppercase: true, maxlength: 40 },
    name: { type: String, trim: true, maxlength: 80 }, // "Berry · 20 g"
    color: {
      name: { type: String, trim: true, maxlength: 60 },
      hex: { type: String, match: /^#[0-9a-fA-F]{6}$/ },
    },
    /** One value per variant type of the product, except the color (lib/catalog/variant-types.ts). */
    options: [
      {
        _id: false,
        key: { type: String, required: true, maxlength: 80 }, // "size-ml"
        value: { type: String, required: true, trim: true, maxlength: 30 }, // "50 ml"
      },
    ],
    size: { type: String, trim: true, maxlength: 30 }, // the first size option, for filters and cards
    priceCents: cents(),
    compareAtCents: cents(false),
    costCents: { ...cents(false), select: false }, // profit reports only
    stock: { type: Number, default: 0, min: 0, validate: Number.isInteger },
    reserved: { type: Number, default: 0, min: 0, validate: Number.isInteger }, // held by unpaid orders
    image: imageRefSchema, // optional variant-specific photo (slot: product)
    isDefault: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
    position: { type: Number, default: 0 },
  },
  { _id: true },
);

const productSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      maxlength: 120,
    },
    brand: { type: Schema.Types.ObjectId, ref: "Brand", required: true, index: true },
    brandName: { type: String, required: true, maxlength: 80 }, // denormalised for cards/search
    categories: [{ type: Schema.Types.ObjectId, ref: "Category", index: true }],
    primaryCategory: { type: Schema.Types.ObjectId, ref: "Category", required: true },
    categoryPaths: [{ type: String }], // ["skincare", "skincare/serums"] — fast listing filters
    collections: [{ type: Schema.Types.ObjectId, ref: "ProductCollection" }],
    tags: [{ type: String, lowercase: true, trim: true, maxlength: 40 }],

    shortDescription: { type: String, maxlength: 300 },
    description: { type: String, maxlength: 20000 }, // sanitised HTML (DOMPurify, server side)
    howToUse: { type: String, maxlength: 5000 },
    ingredients: { type: String, maxlength: 10000 },
    benefits: [{ type: String, maxlength: 200 }],

    images: {
      type: [imageRefSchema], // slot: product (4:5). [0] = main, [1] = hover
      validate: [(v: unknown[]) => v.length <= 12, "Up to 12 images"],
    },
    videoUrl: { type: String, maxlength: 500 }, // key in the media bucket: "videos/<hash>.mp4"

    /** The product's own price and sale price, which variants inherit (lib/catalog/variant-base.ts). */
    base: {
      priceCents: cents(false),
      compareAtCents: cents(false),
    },
    /** Keys of the variant types this product uses; unset on products saved before December 2026. */
    variantTypes: { type: [String], default: undefined },
    variants: {
      type: [variantSchema],
      validate: [(v: unknown[]) => v.length >= 1 && v.length <= 60, "A product needs 1–60 variants"],
    },
    /** Lowest active variant price — kept in sync on save; used for sorting/filtering. */
    priceFromCents: { ...cents(false), index: true },
    onSale: { type: Boolean, default: false, index: true },
    inStock: { type: Boolean, default: false, index: true },

    availability: { type: String, enum: ["ready", "preorder"], default: "ready", index: true },
    preOrderEtaDays: { type: Number, min: 1, max: 120 },

    /** "concern:dryness": values of the filter attributes (lib/catalog/filter-values.ts). */
    filterValues: { type: [String], default: undefined, index: true },
    /** Older products only; replaced by filterValues. */
    attributes: {
      skinTypes: [String],
      concerns: [String],
      finish: [String],
      preferences: [String], // vegan, cruelty-free, fragrance-free …
    },

    flags: {
      featured: { type: Boolean, default: false },
      bestSeller: { type: Boolean, default: false },
      newArrival: { type: Boolean, default: false },
    },
    status: { type: String, enum: ["draft", "active", "archived"], default: "draft", index: true },
    publishedAt: Date,

    rating: { average: { type: Number, default: 0, min: 0, max: 5 }, count: { type: Number, default: 0 } },
    salesCount: { type: Number, default: 0 },
    seo: seoSchema,
  },
  { timestamps: true, toJSON: toJSONOptions },
);

type VariantFields = {
  active: boolean;
  priceCents: number;
  compareAtCents?: number | null;
  stock: number;
  reserved: number;
  isDefault: boolean;
};
type ProductFields = {
  variants: VariantFields[];
  priceFromCents?: number | null;
  onSale: boolean;
  inStock: boolean;
  status: string;
  publishedAt?: Date | null;
};

productSchema.pre("validate", function syncDerived() {
  const doc = this as unknown as ProductFields;
  const active = doc.variants.filter((v) => v.active);
  if (active.length) {
    doc.priceFromCents = Math.min(...active.map((v) => v.priceCents));
    doc.onSale = active.some((v) => v.compareAtCents != null && v.compareAtCents > v.priceCents);
    doc.inStock = active.some((v) => v.stock - v.reserved > 0);
  }
  if (doc.variants.length && !doc.variants.some((v) => v.isDefault)) doc.variants[0].isDefault = true;
  if (doc.status === "active" && !doc.publishedAt) doc.publishedAt = new Date();
});

productSchema.index({ "variants.sku": 1 }, { unique: true });
productSchema.index({ status: 1, categoryPaths: 1, priceFromCents: 1 });
productSchema.index({ status: 1, brand: 1, createdAt: -1 });
productSchema.index({ status: 1, "flags.bestSeller": 1, salesCount: -1 });
productSchema.index({ status: 1, "flags.newArrival": 1, publishedAt: -1 });
// Fallback full-text search (Atlas Search index replaces this for typo-tolerance in Phase 4).
productSchema.index(
  { title: "text", brandName: "text", tags: "text", shortDescription: "text" },
  { weights: { title: 10, brandName: 8, tags: 4, shortDescription: 1 }, name: "product_text" },
);

export type ProductDoc = InferSchemaType<typeof productSchema>;
export const Product = (models.Product as Model<ProductDoc>) || model<ProductDoc>("Product", productSchema);

/* ───────────────────────────── InventoryLog ───────────────────────────── */
const inventoryLogSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    sku: { type: String, required: true },
    delta: { type: Number, required: true }, // +5 received, −1 sold
    before: Number,
    after: Number,
    reason: {
      type: String,
      required: true,
      enum: ["received", "sold", "reserved", "released", "returned", "damaged", "correction", "stocktake"],
    },
    order: { type: Schema.Types.ObjectId, ref: "Order" },
    by: { type: Schema.Types.ObjectId, ref: "User" },
    note: { type: String, maxlength: 500 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
inventoryLogSchema.index({ product: 1, createdAt: -1 });
inventoryLogSchema.index({ sku: 1, createdAt: -1 });

export type InventoryLogDoc = InferSchemaType<typeof inventoryLogSchema>;
export const InventoryLog =
  (models.InventoryLog as Model<InventoryLogDoc>) || model<InventoryLogDoc>("InventoryLog", inventoryLogSchema);
