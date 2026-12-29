/**
 * Plain, serialisable catalogue shapes passed from the server to components.
 * (Mongoose documents never cross into client components.)
 */
import type { MediaAsset } from "@/lib/media/url";
import type { ProductArtSpec } from "@/lib/catalog/art";

export type Badge = "offer" | "new" | "pre-order" | "sold-out" | "best-seller";

export type CardVariant = {
  id: string;
  sku: string;
  /** "Berry · 20 g" — empty for single-variant products. */
  label: string;
  priceCents: number;
  compareAtCents: number | null;
  available: number;
};

/** Everything a product card needs (listing grids, carousels, search, recently viewed). */
export type CardProduct = {
  id: string;
  slug: string;
  title: string;
  brandName: string;
  brandSlug: string;
  categoryPath: string;
  /** Lowest active price, with its compare-at (for the strike-through). */
  priceCents: number;
  compareAtCents: number | null;
  /** True when variants have different prices → "From Rs. …". */
  priceVaries: boolean;
  rating: number;
  reviewCount: number;
  badges: Badge[];
  colors: { name: string; hex: string }[];
  size: string | null;
  variantCount: number;
  /** Default variant, for quick-add on single-variant products. */
  defaultVariant: CardVariant;
  availability: "ready" | "preorder";
  image: MediaAsset | null;
  hoverImage: MediaAsset | null;
  art: ProductArtSpec;
};

export type PdpVariant = CardVariant & {
  color: { name: string; hex: string | null } | null;
  /** Its choice for each variant type of the product, the color included. */
  options: { key: string; name: string; value: string }[];
  image: MediaAsset | null;
};

export type ProductDetail = Omit<CardProduct, "defaultVariant"> & {
  shortDescription: string;
  /** Plain text paragraphs (rich text arrives with the admin editor + DOMPurify in Phase 7). */
  description: string;
  howToUse: string;
  ingredients: string;
  benefits: string[];
  tags: string[];
  /** Filter attributes this product has values for: "Skin type" → ["Dry", "Sensitive"]. */
  facts: { name: string; values: string[] }[];
  images: MediaAsset[];
  videoUrl: string | null;
  variants: PdpVariant[];
  defaultVariantId: string;
  /** A running sale on this product (its price already includes it). */
  sale: { label: string; endsAt: string | null; countdown: boolean } | null;
  preOrderEtaDays: number | null;
  breadcrumb: Crumb[];
  seo: { title: string | null; description: string | null; noindex: boolean };
  updatedAt: string;
};

export type Crumb = { name: string; href: string };

export type BrandSummary = {
  slug: string;
  name: string;
  origin: string | null;
  country: string | null;
  description: string | null;
  logo: MediaAsset | null;
  banner: MediaAsset | null;
  featured: boolean;
  /** Place among the featured brands. */
  position: number;
  productCount: number;
};

export type CategoryNode = {
  id: string;
  name: string;
  slug: string;
  path: string;
  level: number;
  description: string | null;
  /** 3:4 photo for the home page tile. */
  image: MediaAsset | null;
  banner: MediaAsset | null;
  children: CategoryNode[];
  productCount: number;
};

export type FacetValue = { value: string; label: string; count: number };
export type Facet = { key: string; label: string; values: FacetValue[] };

export type ListingResult = {
  products: CardProduct[];
  total: number;
  page: number;
  pages: number;
  facets: Facet[];
  /** Price bounds (rupees) of the products in scope, for the price filter. */
  price: { min: number; max: number };
  /** Counts for the on/off refinements (with every other filter applied). */
  toggles: { sale: number; rating4: number };
};

export type DeliveryZoneInfo = {
  district: string;
  feeCents: number;
  etaDays: string;
  cod: boolean;
};

export type ReviewView = {
  id: string;
  authorName: string;
  rating: number;
  title: string | null;
  body: string;
  verifiedPurchase: boolean;
  photos: MediaAsset[];
  reply: string | null;
  createdAt: string;
};

export type SearchSuggestions = {
  products: Pick<CardProduct, "slug" | "title" | "brandName" | "priceCents" | "priceVaries" | "image" | "art">[];
  brands: { slug: string; name: string }[];
  categories: { path: string; name: string; parent: string | null }[];
};
