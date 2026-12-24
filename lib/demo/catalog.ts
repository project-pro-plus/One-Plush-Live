/**
 * Static navigation content still used by the mega menu (brand links) and the
 * home "Shop by category" tiles. Becomes admin-managed in Phase 7 (CMS → Menu
 * builder / Home). Products and brands on pages come from MongoDB.
 */

import type { ProductArtSpec } from "@/lib/catalog/art";

export type DemoBrand = { slug: string; name: string; origin: string };

export const brands: DemoBrand[] = [
  { slug: "charlotte-tilbury", name: "Charlotte Tilbury", origin: "London" },
  { slug: "dr-jart", name: "Dr. Jart+", origin: "Seoul" },
  { slug: "drunk-elephant", name: "Drunk Elephant", origin: "Houston" },
  { slug: "fenty-beauty", name: "Fenty Beauty", origin: "Los Angeles" },
  { slug: "glow-recipe", name: "Glow Recipe", origin: "New York" },
  { slug: "huda-beauty", name: "Huda Beauty", origin: "Dubai" },
  { slug: "laneige", name: "Laneige", origin: "Seoul" },
  { slug: "rare-beauty", name: "Rare Beauty", origin: "Los Angeles" },
  { slug: "sol-de-janeiro", name: "Sol de Janeiro", origin: "Rio de Janeiro" },
  { slug: "the-ordinary", name: "The Ordinary", origin: "Toronto" },
];

export const shopCategories = [
  { name: "Face Care", href: "/c/skincare", art: { shape: "dropper", tint: "#e7cfc1", cap: "#c9a96e", bg: "#efe4da" } },
  { name: "Makeup", href: "/c/makeup", art: { shape: "lipstick", tint: "#b86a64", cap: "#c9a96e", bg: "#ecdcd5" } },
  {
    name: "Fragrance",
    href: "/c/fragrance",
    art: { shape: "perfume", tint: "#e6c99a", cap: "#2b2522", bg: "#f1e7d6" },
  },
  { name: "Hair", href: "/c/hair", art: { shape: "pump", tint: "#cdbfae", cap: "#2b2522", bg: "#e9e2d8" } },
  { name: "Bath & Body", href: "/c/body", art: { shape: "jar", tint: "#e3c3a4", cap: "#f6efe6", bg: "#f2e8dd" } },
  {
    name: "Sun Care",
    href: "/c/skincare/sun-care",
    art: { shape: "tube", tint: "#f1d79a", cap: "#c9a96e", bg: "#f5ecd8" },
  },
] satisfies { name: string; href: string; art: ProductArtSpec }[];
