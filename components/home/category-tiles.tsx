import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { cn } from "cn";
import { ProductArt } from "@/components/store/product-art";
import { Reveal } from "@/components/motion/reveal";
import { SectionHeading } from "@/components/home/section-heading";
import { MediaImage } from "@/components/media/media-image";
import type { ProductArtSpec } from "@/lib/catalog/art";
import type { MediaAsset } from "@/lib/media/url";

/** A main category with its photo (Admin → Brands & categories), or a drawing. */
export type CategoryTile = { name: string; href: string; image?: MediaAsset | null; art?: ProductArtSpec };

export function CategoryTiles({ categories }: { categories: CategoryTile[] }) {
  return (
    <section aria-labelledby="shop-by-category" className="container-lux py-20 sm:py-28">
      <SectionHeading
        id="shop-by-category"
        eyebrow="Shop by category"
        title={
          <>
            Every ritual, <em>beautifully</em> edited.
          </>
        }
        link={{ label: "Shop all", href: "/shop" }}
      />
      <ul
        className={cn(
          "grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3",
          // One row on large screens for the usual five or six.
          categories.length === 5 ? "md:grid-cols-5" : categories.length === 6 && "xl:grid-cols-6",
          categories.length > 6 && "lg:grid-cols-4",
        )}
      >
        {categories.map((c, i) => (
          <Reveal as="li" key={c.href} delay={i * 0.06}>
            <Link href={c.href} className="group block">
              <div className="relative aspect-[3/4] overflow-hidden" style={{ background: c.art?.bg ?? "#f3ece2" }}>
                {c.image ? (
                  <MediaImage
                    asset={c.image}
                    alt=""
                    fill
                    sizes="(min-width: 1280px) 18vw, (min-width: 768px) 31vw, 47vw"
                    className="object-cover transition-transform duration-[1.2s] ease-[var(--ease-lux)] group-hover:scale-105"
                  />
                ) : c.art ? (
                  <ProductArt
                    art={c.art}
                    bare
                    className="absolute inset-0 p-[12%] transition-transform duration-[1.2s] ease-[var(--ease-lux)] group-hover:scale-105"
                  />
                ) : null}
              </div>
              <div className="mt-4 flex items-center justify-between">
                <span className="font-serif text-xl font-light sm:text-2xl">{c.name}</span>
                <ArrowUpRight
                  className="size-4 stroke-[1.3] transition-transform duration-500 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              </div>
            </Link>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}
