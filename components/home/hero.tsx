"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useReducedMotion } from "motion/react";
import { Pause, Play } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { ProductArt } from "@/components/store/product-art";
import type { ProductArtSpec } from "@/lib/catalog/art";
import type { MediaAsset } from "@/lib/media/url";
import { ArtDirected } from "@/components/media/art-directed";

export type HeroSlide = {
  id: string;
  eyebrow: string;
  /** Rendered as the H1 on the first slide, as a styled paragraph on the others. */
  title: React.ReactNode;
  body: string;
  ctas: { label: string; href: string }[];
  /** Admin-uploaded media (R2). If absent, the CSS still-life `art` is drawn. */
  image?: { src: string; alt: string; blurDataURL?: string };
  /** Admin hero image: 16:9 desktop crop with an optional 4:5 phone crop. */
  media?: { desktop: MediaAsset; mobile: MediaAsset | null };
  video?: { src: string; poster: string };
  art: { background: string; products: ProductArtSpec[] };
};

const AUTOPLAY_MS = 7000;

/**
 * Home hero slider (Admin → CMS → Hero slides).
 * Image rules (12A.3): only the FIRST slide's image is preloaded/eager with
 * fetchPriority="high" (Next 16 replacement for `priority`); others lazy-load.
 * Autoplay pauses on hover/focus, has a visible pause control (WCAG 2.2.2),
 * and is off for reduced-motion users.
 */
export function Hero({ slides }: { slides: HeroSlide[] }) {
  const [index, setIndex] = useState(0);
  const reduceMotion = useReducedMotion();
  // `null` = follow the user's motion preference; true/false = they pressed play/pause.
  const [userPlaying, setUserPlaying] = useState<boolean | null>(null);
  const playing = userPlaying ?? !reduceMotion;
  const [hovering, setHovering] = useState(false);
  const count = slides.length;

  const go = useCallback((i: number) => setIndex((i + count) % count), [count]);

  useEffect(() => {
    if (!playing || hovering || count < 2) return;
    const t = window.setTimeout(() => go(index + 1), AUTOPLAY_MS);
    return () => window.clearTimeout(t);
  }, [playing, hovering, index, count, go]);

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured"
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      onFocusCapture={() => setHovering(true)}
      onBlurCapture={() => setHovering(false)}
      className="relative -mt-[var(--header-total)] h-[calc(100svh-2.75rem)] max-h-[60rem] min-h-[36rem] overflow-hidden bg-ink text-cream sm:h-[calc(100svh-2.25rem)]"
    >
      {slides.map((slide, i) => {
        const active = i === index;
        return (
          <div
            key={slide.id}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${count}`}
            aria-hidden={!active}
            inert={!active}
            className={cn(
              "absolute inset-0 transition-opacity duration-[1.4s] ease-[var(--ease-lux)]",
              active ? "opacity-100" : "pointer-events-none opacity-0",
            )}
          >
            <SlideMedia slide={slide} first={i === 0} active={active} still={!!reduceMotion} />

            <div
              className={cn(
                "container-lux relative flex h-full flex-col justify-end pt-[var(--header-total)] pb-28 transition-opacity sm:pb-32 lg:justify-center lg:pb-16",
                // Outgoing copy fades quickly so two headlines never overlap mid-crossfade.
                active ? "opacity-100 delay-500 duration-700" : "opacity-0 duration-300",
              )}
            >
              <div className={cn("max-w-3xl", active && "[&>*]:animate-fade-up")}>
                <p className="eyebrow text-champagne">{slide.eyebrow}</p>
                {i === 0 ? (
                  <h1 className="display mt-5 text-[clamp(2.25rem,6vw,5rem)] leading-[1.02] font-light [&_em]:text-champagne">
                    {slide.title}
                  </h1>
                ) : (
                  <p className="display mt-5 font-serif text-[clamp(2.25rem,6vw,5rem)] leading-[1.02] font-light [&_em]:text-champagne">
                    {slide.title}
                  </p>
                )}
                {slide.body && (
                  <p
                    className="mt-6 max-w-lg text-[0.95rem] leading-relaxed text-cream/85 sm:text-base"
                    style={{ animationDelay: "120ms" }}
                  >
                    {slide.body}
                  </p>
                )}
                <div className="mt-9 flex flex-col gap-3 sm:flex-row" style={{ animationDelay: "220ms" }}>
                  {slide.ctas.map((c, ci) => (
                    <Button key={c.href} asChild variant={ci === 0 ? "light" : "outline-light"}>
                      <Link href={c.href}>{c.label}</Link>
                    </Button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );
      })}

      {/* Controls */}
      {count > 1 && (
        <div className="container-lux pointer-events-none absolute inset-x-0 bottom-5 flex items-center gap-3 sm:bottom-8">
          <div className="pointer-events-auto flex items-center gap-1">
            {slides.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => go(i)}
                aria-label={`Show slide ${i + 1}`}
                aria-current={i === index}
                className="group/dot grid h-11 w-10 place-items-center"
              >
                <span className="relative block h-px w-8 overflow-hidden bg-cream/35">
                  <span
                    key={`${index}-${playing}-${hovering}`}
                    className={cn(
                      "absolute inset-y-0 left-0 bg-cream",
                      i < index || (i === index && (!playing || hovering)) ? "w-full" : "w-0",
                      i === index && playing && !hovering && "animate-[op-progress_7s_linear_forwards]",
                    )}
                  />
                </span>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setUserPlaying(!playing)}
            className="pointer-events-auto grid size-11 place-items-center rounded-full border border-cream/30 transition-colors hover:bg-cream/10"
            aria-label={playing ? "Pause slideshow" : "Play slideshow"}
          >
            {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
          </button>
        </div>
      )}
    </section>
  );
}

function SlideMedia({
  slide,
  first,
  active,
  still,
}: {
  slide: HeroSlide;
  first: boolean;
  active: boolean;
  still: boolean;
}) {
  if (slide.video && !(still && (slide.media || slide.image))) {
    return (
      <video
        className="absolute inset-0 h-full w-full object-cover"
        src={slide.video.src}
        poster={slide.video.poster}
        muted
        autoPlay={active}
        loop
        playsInline
        preload={first ? "auto" : "none"}
        aria-hidden="true"
      />
    );
  }
  if (slide.media) {
    return (
      <>
        <ArtDirected
          desktop={slide.media.desktop}
          mobile={slide.media.mobile}
          eager={first}
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/30 to-ink/40" />
      </>
    );
  }
  if (slide.image) {
    return (
      <>
        <Image
          src={slide.image.src}
          alt={slide.image.alt}
          fill
          sizes="100vw"
          quality={90}
          preload={first}
          loading={first ? "eager" : "lazy"}
          fetchPriority={first ? "high" : "auto"}
          placeholder={slide.image.blurDataURL ? "blur" : "empty"}
          blurDataURL={slide.image.blurDataURL}
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/30 to-ink/40" />
      </>
    );
  }
  // CSS/SVG still-life (no image request).
  const [a, b, c] = slide.art.products;
  return (
    <div className="grain grain-light absolute inset-0" style={{ background: slide.art.background }} aria-hidden="true">
      <div className="absolute inset-y-0 right-0 flex w-full items-start justify-center pt-[calc(var(--header-total)+3vh)] opacity-70 lg:w-[58%] lg:items-center lg:pt-[var(--header-total)] lg:opacity-100">
        <div className="relative flex h-[34vh] max-h-[34rem] w-full max-w-[44rem] items-end justify-center lg:h-[50vh]">
          {/* plinth */}
          <div className="absolute bottom-[4%] left-1/2 h-[10%] w-[78%] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(closest-side,rgb(201_169_110/0.28),transparent)]" />
          {b && (
            <ProductArt
              art={b}
              bare
              className="relative -mr-[6%] h-[62%] w-auto drop-shadow-[0_30px_40px_rgb(0_0_0/0.35)]"
            />
          )}
          {a && (
            <ProductArt
              art={a}
              bare
              className="relative z-10 h-full w-auto drop-shadow-[0_40px_50px_rgb(0_0_0/0.45)]"
            />
          )}
          {c && (
            <ProductArt
              art={c}
              bare
              className="relative -ml-[6%] h-[52%] w-auto drop-shadow-[0_30px_40px_rgb(0_0_0/0.35)]"
            />
          )}
        </div>
      </div>
      <div className="absolute inset-0 bg-gradient-to-r from-ink/75 via-ink/30 to-transparent max-lg:bg-gradient-to-t max-lg:from-ink max-lg:via-ink/70 max-lg:via-45% max-lg:to-transparent" />
    </div>
  );
}
