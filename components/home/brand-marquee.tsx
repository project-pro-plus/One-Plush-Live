import Link from "next/link";
import { BrandLogo } from "@/components/store/brand-logo";
import type { MediaAsset } from "@/lib/media/url";

type BrandLink = { slug: string; name: string; logo: MediaAsset | null };

/**
 * Auto-scrolling strip of brand logos (Admin → Brands & categories → Logo).
 * Logos show their own brand colour across most of the strip; only the
 * two edges are tinted champagne. "lighten" recolours the dark logos and leaves the ivory as it is,
 * so each logo turns to its real colour as it leaves the edge.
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
            className="flex h-16 items-center px-8 whitespace-nowrap sm:px-12"
          >
            <BrandLogo name={b.name} logo={b.logo} />
          </Link>
        </li>
      ))}
    </ul>
  );
  return (
    <section
      aria-label="Our brands"
      className="relative isolate overflow-hidden border-y border-line bg-ivory py-7 sm:py-9"
    >
      <div className="flex w-max animate-marquee focus-within:[animation-play-state:paused] hover:[animation-play-state:paused]">
        {row(false)}
        {row(true)}
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,var(--op-champagne)_2%,transparent_16%,transparent_84%,var(--op-champagne)_98%)] mix-blend-lighten"
      />
    </section>
  );
}
