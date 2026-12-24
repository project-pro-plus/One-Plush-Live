/** Bag shapes shared by the server and the browser (client-safe, all money in cents). */
import type { ProductArtSpec } from "@/lib/catalog/art";
import type { MediaAsset } from "@/lib/media/url";

export const MAX_QTY = 10;
export const MAX_LINES = 40;

export type CartLineView = {
  variantId: string;
  productId: string;
  slug: string;
  sku: string;
  title: string;
  brandName: string;
  /** "Berry · 20 g" */
  variant: string | null;
  priceCents: number;
  compareAtCents: number | null;
  qty: number;
  /** Most that can be bought now (stock, or MAX_QTY for pre-orders). */
  maxQty: number;
  lineTotalCents: number;
  availability: "ready" | "preorder";
  preOrderEtaDays: number | null;
  /** Can't be bought right now — left out of the totals. */
  issue: "sold_out" | "unavailable" | null;
  image: MediaAsset | null;
  art: ProductArtSpec;
};

export type CartView = {
  lines: CartLineView[];
  saved: CartLineView[];
  count: number;
  subtotalCents: number;
  /** Offers and coupon together. */
  discountCents: number;
  /** Automatic offers in use (Admin → Promotions), each with what it takes off. */
  promotions: { label: string; amountCents: number }[];
  coupon: { code: string; label: string; freeDelivery: boolean; amountCents: number; problem: string | null } | null;
  /** By coupon or offer (the spend threshold is separate). */
  freeDelivery: boolean;
  /** Free gift with purchase, added to the order automatically. */
  gift: {
    title: string;
    brandName: string;
    variant: string | null;
    slug: string;
    image: MediaAsset | null;
    art: ProductArtSpec;
    label: string;
  } | null;
  giftWrap: boolean;
  giftWrapFeeCents: number;
  giftWrapAvailable: boolean;
  giftMessage: string;
  freeDeliveryThresholdCents: number;
  /** Things that changed since the shopper last looked, e.g. "Only 2 of … left". */
  notices: string[];
};

export const EMPTY_CART: CartView = {
  lines: [],
  saved: [],
  count: 0,
  subtotalCents: 0,
  discountCents: 0,
  promotions: [],
  coupon: null,
  freeDelivery: false,
  gift: null,
  giftWrap: false,
  giftWrapFeeCents: 0,
  giftWrapAvailable: false,
  giftMessage: "",
  freeDeliveryThresholdCents: 0,
  notices: [],
};

export type DeliveryMethod = "standard" | "express";
export type PaymentMethod = "payhere" | "cod" | "bank_transfer";

export type Totals = {
  subtotalCents: number;
  discountCents: number;
  deliveryCents: number;
  codFeeCents: number;
  giftWrapCents: number;
  /** VAT: already inside the total, unless prices are configured without VAT. */
  taxCents: number;
  taxIncluded: boolean;
  totalCents: number;
};

export type Quote = {
  cart: CartView;
  /** Null until a district is chosen (delivery can't be priced yet). */
  totals: Totals | null;
  delivery: { method: DeliveryMethod; costCents: number; eta: string }[];
  payments: { method: PaymentMethod; label: string; note: string; available: boolean }[];
};
