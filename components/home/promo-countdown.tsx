"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { RichTitle } from "@/components/content/rich-title";
import { MediaImage } from "@/components/media/media-image";
import { Button } from "@/components/ui/button";
import type { MediaAsset } from "@/lib/media/url";

export type FlashSlide = {
  id: string;
  title: string;
  endsAt: string;
  cta: { label: string; href: string };
  image: MediaAsset | null;
};

type Parts = { d: number; h: number; m: number; s: number };

function diff(endsAt: number, now: number): Parts | null {
  const ms = endsAt - now;
  if (ms <= 0) return null;
  const s = Math.floor(ms / 1000);
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

const CELLS: [keyof Parts, string][] = [
  ["d", "Days"],
  ["h", "Hours"],
  ["m", "Mins"],
  ["s", "Secs"],
];

const ROTATE_MS = 7000;

function Countdown({ parts }: { parts: Parts | undefined }) {
  return (
    <div role="timer" aria-live="off" aria-label="Ends in" className="grid max-w-md grid-cols-4 gap-2 sm:gap-3">
      {CELLS.map(([k, label]) => (
        <div key={k} className="border border-current/20 px-1 py-3 text-center sm:py-4">
          <span className="block font-serif text-3xl font-light tabular-nums sm:text-5xl">
            {parts ? String(parts[k]).padStart(2, "0") : "––"}
          </span>
          <span className="mt-1 block text-[0.58rem] font-medium tracking-[0.18em] uppercase opacity-70">{label}</span>
        </div>
      ))}
    </div>
  );
}

function Slide({ sale, eyebrow, parts, first }: { sale: FlashSlide; eyebrow: string; parts?: Parts; first: boolean }) {
  return (
    <div
      className={`grid items-center gap-8 lg:gap-14 ${sale.image ? "lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]" : ""}`}
    >
      <div className="min-w-0">
        <p className="eyebrow text-champagne">{eyebrow}</p>
        {first ? (
          <h2 className="display mt-4 text-[clamp(2rem,4.5vw,3.5rem)] leading-[1.05] break-words [&_em]:text-champagne">
            <RichTitle text={sale.title} />
          </h2>
        ) : (
          <p className="display mt-4 text-[clamp(2rem,4.5vw,3.5rem)] leading-[1.05] break-words [&_em]:text-champagne">
            <RichTitle text={sale.title} />
          </p>
        )}
        <p className="eyebrow mt-8 mb-3 opacity-70">Ends in</p>
        <Countdown parts={parts} />
        <Button asChild variant="light" className="mt-8">
          <Link href={sale.cta.href}>{sale.cta.label}</Link>
        </Button>
      </div>
      {sale.image && (
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-current/5">
          <MediaImage
            asset={sale.image}
            sizes="(min-width: 1440px) 640px, (min-width: 1024px) 45vw, 100vw"
            fill
            className="object-cover"
          />
        </div>
      )}
    </div>
  );
}

/**
 * Flash-sale band (Admin → Promotions → Flash sales): title, live countdown, a button
 * and a banner picture. Several sales running at once take turns, one per slide.
 * The clock is only read in effects (never during render) so the band can be
 * prerendered; the server is still the authority on whether a sale is live.
 */
export function PromoCountdown({ eyebrow, sales }: { eyebrow: string; sales: FlashSlide[] }) {
  const [now, setNow] = useState<number | null>(null);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const t = window.setInterval(tick, 1000);
    return () => window.clearInterval(t);
  }, []);

  // Sales drop out of the slider the moment they end.
  const live = now == null ? sales : sales.filter((s) => new Date(s.endsAt).getTime() > now);
  const count = live.length;
  const current = count ? index % count : 0;

  useEffect(() => {
    if (count < 2 || paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setTimeout(() => setIndex((i) => (i + 1) % count), ROTATE_MS);
    return () => window.clearTimeout(t);
  }, [count, paused, current]);

  if (!count) return null;
  const go = (i: number) => setIndex((i + count) % count);

  return (
    <section
      aria-label="Limited-time offer"
      aria-roledescription={count > 1 ? "carousel" : undefined}
      className="grain grain-light relative overflow-hidden bg-promo text-promo-foreground"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div
        className="pointer-events-none absolute -top-1/2 -right-1/4 h-[200%] w-[70%] rounded-full bg-[radial-gradient(closest-side,rgb(201_169_110/0.22),transparent)]"
        aria-hidden="true"
      />
      <div className="container-lux relative py-14 sm:py-20">
        <div className="overflow-hidden">
          <div
            className="flex transition-transform duration-700 ease-out motion-reduce:transition-none"
            style={{ transform: `translateX(-${current * 100}%)` }}
          >
            {live.map((sale, i) => (
              <div
                key={sale.id}
                className="w-full shrink-0"
                role={count > 1 ? "group" : undefined}
                aria-roledescription={count > 1 ? "slide" : undefined}
                aria-label={count > 1 ? `${i + 1} of ${count}` : undefined}
                aria-hidden={i !== current || undefined}
                inert={i !== current}
              >
                <Slide
                  sale={sale}
                  eyebrow={eyebrow}
                  first={i === 0}
                  parts={now == null ? undefined : (diff(new Date(sale.endsAt).getTime(), now) ?? undefined)}
                />
              </div>
            ))}
          </div>
        </div>

        {count > 1 && (
          <div className="mt-8 flex items-center gap-4">
            <button
              type="button"
              onClick={() => go(current - 1)}
              aria-label="Previous sale"
              className="grid size-9 place-items-center border border-current/30 transition-colors hover:bg-cream hover:text-ink"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2">
              {live.map((sale, i) => (
                <button
                  key={sale.id}
                  type="button"
                  onClick={() => go(i)}
                  aria-label={`Show sale ${i + 1}`}
                  aria-current={i === current || undefined}
                  className={`h-1.5 transition-all ${i === current ? "w-8 bg-champagne" : "w-3 bg-current/35 hover:bg-current/60"}`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => go(current + 1)}
              aria-label="Next sale"
              className="grid size-9 place-items-center border border-current/30 transition-colors hover:bg-cream hover:text-ink"
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
