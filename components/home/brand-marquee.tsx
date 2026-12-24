import Link from "next/link";
type BrandLink = { slug: string; name: string; origin: string | null };

/**
 * Auto-scrolling brand strip. Typographic for now; when brand logos are
 * uploaded they render as small `unoptimized` images (Image Rules 12A.2).
 * The list is duplicated for a seamless loop; the copy is hidden from AT.
 * Pauses on hover/focus; static for reduced-motion users (global CSS rule).
 */
export function BrandMarquee({ brands }: { brands: BrandLink[] }) {
  const row = (hidden: boolean) => (
    <ul className="flex shrink-0 items-center" aria-hidden={hidden || undefined}>
      {brands.map((b) => (
        <li key={b.slug} className="flex items-center">
          <Link
            href={`/brands/${b.slug}`}
            tabIndex={hidden ? -1 : undefined}
            className="px-7 font-serif text-2xl font-light whitespace-nowrap text-ink/80 transition-colors hover:text-ink sm:px-10 sm:text-3xl"
          >
            {b.name}
          </Link>
          <span className="text-champagne" aria-hidden="true">
            ✦
          </span>
        </li>
      ))}
    </ul>
  );
  return (
    <section aria-label="Our brands" className="overflow-hidden border-y border-line bg-ivory py-7 sm:py-9">
      <div className="flex w-max animate-marquee focus-within:[animation-play-state:paused] hover:[animation-play-state:paused]">
        {row(false)}
        {row(true)}
      </div>
    </section>
  );
}
