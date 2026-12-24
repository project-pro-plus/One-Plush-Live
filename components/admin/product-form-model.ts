import type { SeoValue } from "@/components/admin/seo-fields";
import type { MediaAsset } from "@/lib/media/url";

/**
 * Product editor shapes and the blank variant. Kept out of product-form.tsx ("use client")
 * because the server page calls emptyVariant() when it opens a new product.
 */
export type VariantForm = {
  id: string | null;
  sku: string;
  barcode: string;
  name: string;
  shadeName: string;
  shadeHex: string;
  shadeFamily: string;
  size: string;
  price: string;
  compareAt: string;
  cost: string;
  stock: string;
  lowStockThreshold: string;
  weightGrams: string;
  image: MediaAsset | null;
  isDefault: boolean;
  active: boolean;
  reserved: number;
};
export type AttrKey = "skinTypes" | "concerns" | "finish" | "preferences";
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
  variants: VariantForm[];
  availability: "ready" | "preorder";
  preOrderEtaDays: string;
  attributes: Record<AttrKey, string[]>;
  flags: { featured: boolean; bestSeller: boolean; newArrival: boolean };
  status: "draft" | "active" | "archived";
  seo: SeoValue;
};

export const emptyVariant = (): VariantForm => ({
  id: null,
  sku: "",
  barcode: "",
  name: "",
  shadeName: "",
  shadeHex: "",
  shadeFamily: "",
  size: "",
  price: "",
  compareAt: "",
  cost: "",
  stock: "0",
  lowStockThreshold: "3",
  weightGrams: "",
  image: null,
  isDefault: false,
  active: true,
  reserved: 0,
});
