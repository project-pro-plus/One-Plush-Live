import type { SeoValue } from "@/components/admin/seo-fields";
import type { MediaAsset } from "@/lib/media/url";

/**
 * Product editor shapes and the blank variant. Kept out of product-form.tsx ("use client")
 * because the server page calls emptyVariant() when it opens a new product.
 */
export type VariantForm = {
  id: string | null;
  sku: string;
  name: string;
  /** Empty = the same as the product. */
  price: string;
  sale: string;
  /** Variant type key → value. */
  options: Record<string, string>;
  colorHex: string;
  cost: string;
  stock: string;
  image: MediaAsset | null;
  isDefault: boolean;
  active: boolean;
  reserved: number;
};
export type ProductForm = {
  title: string;
  slug: string;
  brand: string;
  categories: string[];
  tags: string;
  shortDescription: string;
  description: string;
  howToUse: string;
  ingredients: string;
  benefits: string;
  images: MediaAsset[];
  videoUrl: string;
  price: string;
  sale: string;
  /** Keys of the variant types this product uses. */
  variantTypes: string[];
  variants: VariantForm[];
  availability: "ready" | "preorder";
  preOrderEtaDays: string;
  /** "concern:dryness" (lib/catalog/filter-values.ts). */
  filterValues: string[];
  flags: { featured: boolean; bestSeller: boolean; newArrival: boolean };
  status: "draft" | "active" | "archived";
  seo: SeoValue;
};

/** Stock a new variant starts with; staff can change it before saving. */
export const NEW_STOCK = "5";

export const emptyVariant = (): VariantForm => ({
  id: null,
  sku: "",
  name: "",
  price: "",
  sale: "",
  options: {},
  colorHex: "",
  cost: "",
  stock: NEW_STOCK,
  image: null,
  isDefault: false,
  active: true,
  reserved: 0,
});
