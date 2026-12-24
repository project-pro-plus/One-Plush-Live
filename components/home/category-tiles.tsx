import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ProductArt } from "@/components/store/product-art";
import { Reveal } from "@/components/motion/reveal";
import { SectionHeading } from "@/components/home/section-heading";
import type { ProductArtSpec } from "@/lib/catalog/art";

export function CategoryTiles({ categories }: { categories: { name: string; href: string; art: ProductArtSpec }[] }) {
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
        link={{ label: "View all categories", href: "/brands" }}
      />
      <ul className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-6">
        {categories.map((c, i) => (
          <Reveal as="li" key={c.href} delay={i * 0.06}>
            <Link href={c.href} className="group block">
              <div className="relative aspect-[3/4] overflow-hidden" style={{ background: c.art.bg }}>
                <ProductArt
                  art={c.art}
                  bare
                  className="absolute inset-0 p-[12%] transition-transform duration-[1.2s] ease-[var(--ease-lux)] group-hover:scale-105"
                />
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
