import { textOf } from "@/lib/admin/html";
import { absoluteUrl } from "@/lib/seo/json-ld";
import { variantUrl } from "@/lib/media/url";
import type { ProductDetail } from "@/lib/catalog/types";

/** schema.org Product with one Offer per variant. Ratings appear only when real reviews exist. */
export function productLd(p: ProductDetail) {
  const url = absoluteUrl(`/p/${p.slug}`);
  const images = p.images.slice(0, 4).map((i) => absoluteUrl(variantUrl(i.key, i.widths[i.widths.length - 1])));
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.title,
    description: textOf(p.shortDescription || p.description).slice(0, 5000),
    brand: { "@type": "Brand", name: p.brandName },
    url,
    ...(images.length ? { image: images } : {}),
    ...(p.variants.length === 1 ? { sku: p.variants[0].sku } : {}),
    offers: p.variants.map((v) => ({
      "@type": "Offer",
      sku: v.sku,
      ...(v.label ? { name: v.label } : {}),
      url,
      priceCurrency: "LKR",
      price: (v.priceCents / 100).toFixed(2),
      itemCondition: "https://schema.org/NewCondition",
      availability: `https://schema.org/${
        p.availability === "preorder" ? "PreOrder" : v.available > 0 ? "InStock" : "OutOfStock"
      }`,
    })),
    ...(p.reviewCount > 0
      ? { aggregateRating: { "@type": "AggregateRating", ratingValue: p.rating, reviewCount: p.reviewCount } }
      : {}),
  };
}
