/**
 * Cache tags for catalogue data. The admin (Phase 7) calls `updateTag(...)` with
 * these after an edit, so storefront pages refresh immediately instead of
 * waiting for their cache lifetime.
 */
export const TAGS = {
  products: "products",
  product: (slug: string) => `product:${slug}`,
  brands: "brands",
  categories: "categories",
  attributes: "attributes",
  reviews: (productId: string) => `reviews:${productId}`,
  delivery: "delivery-zones",
  search: "search",
  collections: "collections",
  settings: "settings",
  content: "content",
  pages: "pages",
  posts: "posts",
  promotions: "promotions",
} as const;
