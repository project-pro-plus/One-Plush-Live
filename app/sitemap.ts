import type { MetadataRoute } from "next";
import { getBrands, getCategoryTree, getSitemapProducts } from "@/lib/catalog/queries";
import { absoluteUrl } from "@/lib/seo/json-ld";
import type { CategoryNode } from "@/lib/catalog/types";

/** Refreshes with the catalogue cache (admin edits revalidate the same tags). Empty categories are left out. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, brands, tree] = await Promise.all([getSitemapProducts(), getBrands(), getCategoryTree()]);
  const categories: string[] = [];
  const walk = (nodes: CategoryNode[]) =>
    nodes.forEach((n) => {
      if (n.productCount > 0) categories.push(n.path);
      walk(n.children);
    });
  walk(tree);

  return [
    { url: absoluteUrl("/"), changeFrequency: "daily", priority: 1 },
    ...["/shop", "/new-in", "/best-sellers", "/offers", "/ready-stock", "/pre-order", "/brands"].map((p) => ({
      url: absoluteUrl(p),
      changeFrequency: "daily" as const,
      priority: 0.7,
    })),
    ...categories.map((p) => ({ url: absoluteUrl(`/c/${p}`), changeFrequency: "daily" as const, priority: 0.8 })),
    ...brands
      .filter((b) => b.productCount > 0)
      .map((b) => ({ url: absoluteUrl(`/brands/${b.slug}`), changeFrequency: "weekly" as const, priority: 0.6 })),
    ...products.map((p) => ({ url: absoluteUrl(`/p/${p.slug}`), lastModified: p.updatedAt, priority: 0.9 })),
  ];
}
