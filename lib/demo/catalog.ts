/**
 * Static navigation content still used by the mega menu (brand links) and the
 * home "Shop by category" tiles. Becomes admin-managed in Phase 7 (CMS → Menu
 * builder / Home). Products and brands on pages come from MongoDB.
 */

import type { ProductArtSpec } from "@/lib/catalog/art";

export type DemoBrand = { slug: string; name: string; origin: string };

export const brands: DemoBrand[] = [
  { slug: "rhode", name: "Rhode", origin: "Los Angeles" },
  { slug: "rare-beauty", name: "Rare Beauty", origin: "Los Angeles" },
  { slug: "charlotte-tilbury", name: "Charlotte Tilbury", origin: "London" },
  { slug: "sephora-collection", name: "Sephora Collection", origin: "Paris" },
  { slug: "kerastase", name: "Kérastase", origin: "Paris" },
  { slug: "sol-de-janeiro", name: "Sol de Janeiro", origin: "Rio de Janeiro" },
  { slug: "kayali", name: "Kayali", origin: "Dubai" },
  { slug: "the-ordinary", name: "The Ordinary", origin: "Toronto" },
  { slug: "huda-beauty", name: "Huda Beauty", origin: "Dubai" },
  { slug: "biodance", name: "Biodance", origin: "Seoul" },
  { slug: "mac-cosmetics", name: "MAC Cosmetics", origin: "Toronto" },
  { slug: "torriden", name: "Torriden", origin: "Seoul" },
  { slug: "summer-fridays", name: "Summer Fridays", origin: "Los Angeles" },
  { slug: "laneige", name: "Laneige", origin: "Seoul" },
  { slug: "carolina-herrera", name: "Carolina Herrera", origin: "New York" },
];

/** Home tiles while no main category has a photo in the admin. */
export const shopCategories = [
  { name: "Skincare", href: "/c/skincare", art: { shape: "dropper", tint: "#e7cfc1", cap: "#c9a96e", bg: "#efe4da" } },
  { name: "Makeup", href: "/c/makeup", art: { shape: "lipstick", tint: "#b86a64", cap: "#c9a96e", bg: "#ecdcd5" } },
  {
    name: "Fragrance",
    href: "/c/fragrance",
    art: { shape: "perfume", tint: "#e6c99a", cap: "#2b2522", bg: "#f1e7d6" },
  },
  { name: "Hair", href: "/c/hair", art: { shape: "pump", tint: "#cdbfae", cap: "#2b2522", bg: "#e9e2d8" } },
  { name: "Bath & Body", href: "/c/body", art: { shape: "jar", tint: "#e3c3a4", cap: "#f6efe6", bg: "#f2e8dd" } },
] satisfies { name: string; href: string; art: ProductArtSpec }[];
