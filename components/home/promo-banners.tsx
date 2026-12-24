import Link from "next/link";
import { RichTitle } from "@/components/content/rich-title";
import { MediaImage } from "@/components/media/media-image";
import type { BannerView } from "@/lib/content/site";

/** Admin “Home promo banners” (3:1 images), stacked full width. */
export function PromoBanners({ banners }: { banners: BannerView[] }) {
  if (!banners.length) return null;
  return (
    <section aria-label="Promotions" className="container-lux space-y-4 py-10 sm:py-14">
      {banners.map((b) => {
        const href = b.ctas[0]?.href;
        const inner = (
          <>
            {b.imageDesktop ? (
              <MediaImage
                asset={b.imageDesktop}
                fill
                sizes="(max-width: 1440px) 100vw, 1440px"
                className="object-cover transition-transform duration-[1.2s] group-hover:scale-[1.02]"
              />
            ) : (
              <span
                aria-hidden="true"
                className="absolute inset-0 bg-[radial-gradient(120%_90%_at_80%_10%,#f3e4d6_0%,#e7d6c4_45%,#d8c2aa_100%)]"
              />
            )}
            {(b.title || b.eyebrow) && (
              <span className="relative flex h-full max-w-xl flex-col justify-center gap-2 bg-gradient-to-r from-cream/90 via-cream/60 to-transparent p-6 sm:p-10">
                {b.eyebrow && <span className="eyebrow text-taupe-strong">{b.eyebrow}</span>}
                {b.title && (
                  <span className="font-serif text-2xl leading-tight font-light sm:text-4xl [&_em]:text-brand-accent-text">
                    <RichTitle text={b.title} />
                  </span>
                )}
                {b.body && <span className="hidden text-sm text-taupe-strong sm:block">{b.body}</span>}
                {b.ctas[0] && (
                  <span className="mt-2 text-[0.7rem] font-medium tracking-[0.16em] uppercase underline underline-offset-4">
                    {b.ctas[0].label}
                  </span>
                )}
              </span>
            )}
          </>
        );
        const cls = "group relative block aspect-[3/1] min-h-44 overflow-hidden bg-sand";
        return href ? (
          <Link key={b.id} href={href} className={cls}>
            {inner}
          </Link>
        ) : (
          <div key={b.id} className={cls}>
            {inner}
          </div>
        );
      })}
    </section>
  );
}
