"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { Pause, Play } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { ArtDirected } from "@/components/media/art-directed";
import type { HeroButton } from "@/lib/content/hero";
import type { MediaAsset } from "@/lib/media/url";

export type HeroContent = {
  eyebrow: string;
  title: React.ReactNode;
  body: string;
  /** They take turns under the fixed text. */
  buttons: HeroButton[];
  /** Fills the whole hero, muted and looping. */
  video?: { src: string; poster?: string };
  /** Admin hero image: 16:9 desktop crop with an optional 4:5 phone crop. Used when there is no video. */
  media?: { desktop: MediaAsset; mobile: MediaAsset | null };
};

/** Matches the 7s of the `op-progress` bar below. */
const AUTOPLAY_MS = 7000;

/**
 * Home hero (Admin → Content → Banners → Home hero). The text stays; only the button changes. One pause control stops both the video
 * and the changing button (WCAG 2.2.2), and neither moves for reduced-motion visitors.
 */
export function Hero({ eyebrow, title, body, buttons, video, media }: HeroContent) {
  const [index, setIndex] = useState(0);
  const reduceMotion = useReducedMotion();
  // `null` = follow the visitor's motion preference; true/false = they pressed play/pause.
  const [userPlaying, setUserPlaying] = useState<boolean | null>(null);
  const playing = userPlaying ?? !reduceMotion;
  // A button never changes while someone is pointing at it or has it focused.
  const [held, setHeld] = useState(false);
  const count = buttons.length;
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!playing || held || count < 2) return;
    const t = window.setTimeout(() => setIndex((index + 1) % count), AUTOPLAY_MS);
    return () => window.clearTimeout(t);
  }, [playing, held, index, count]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (!playing || (connection?.saveData && userPlaying === null)) return el.pause();
    // Browsers only autoplay muted video, and the server-rendered tag has no `muted` attribute.
    el.muted = true;
    // Refused (e.g. low-power mode): the poster stays, which is fine.
    el.play().catch(() => {});
  }, [playing, userPlaying, video?.src]);

  return (
    <section
      aria-label="Featured"
      className="relative -mt-[var(--header-total)] h-[calc(100svh-2.75rem)] max-h-[60rem] min-h-[36rem] overflow-hidden bg-ink text-cream sm:h-[calc(100svh-2.25rem)]"
    >
      <div
        className="grain grain-light absolute inset-0"
        style={{ background: "radial-gradient(75% 70% at 50% 48%, #4a3b30 0%, #2b2522 48%, #14110f 100%)" }}
        aria-hidden="true"
      />
      {video ? (
        <video
          ref={videoRef}
          className="absolute inset-0 h-full w-full object-cover object-[58%_50%] md:object-center"
          src={video.src}
          poster={video.poster}
          muted
          loop
          playsInline
          // Downloaded only when it plays: visitors with reduced motion or data saving get the poster.
          preload="none"
          aria-hidden="true"
          tabIndex={-1}
        />
      ) : (
        media && (
          <ArtDirected
            desktop={media.desktop}
            mobile={media.mobile}
            eager
            className="absolute inset-0 h-full w-full object-cover"
          />
        )
      )}
      {(video || media) && (
        <div
          className="absolute inset-0 bg-[radial-gradient(70%_60%_at_50%_52%,rgb(26_23_21/0.64),rgb(26_23_21/0.35)),linear-gradient(to_bottom,rgb(26_23_21/0.6),transparent_35%,transparent_65%,rgb(26_23_21/0.55))]"
          aria-hidden="true"
        />
      )}

      <div className="container-lux relative flex h-full flex-col items-center justify-center pt-[var(--header-total)] pb-20 text-center">
        <div className="flex max-w-4xl flex-col items-center [&>*]:animate-fade-up">
          {eyebrow && <p className="eyebrow text-champagne">{eyebrow}</p>}
          <h1 className="display mt-5 text-[clamp(2.25rem,6vw,5rem)] leading-[1.02] font-light [&_em]:text-champagne">
            {title}
          </h1>
          {body && (
            <p
              className="mt-6 max-w-lg text-[0.95rem] leading-relaxed text-cream/85 sm:text-base"
              style={{ animationDelay: "120ms" }}
            >
              {body}
            </p>
          )}
          {count > 0 && (
            <div
              className="mt-9 grid w-full justify-items-center"
              style={{ animationDelay: "220ms" }}
              onMouseEnter={() => setHeld(true)}
              onMouseLeave={() => setHeld(false)}
              onFocusCapture={() => setHeld(true)}
              onBlurCapture={() => setHeld(false)}
            >
              {buttons.map((b, i) => (
                <div
                  key={i}
                  inert={i !== index}
                  className={cn(
                    // All sit in the same grid cell, so the text above never moves.
                    "col-start-1 row-start-1 transition-opacity",
                    // The old label is gone before the new one appears.
                    i === index ? "opacity-100 delay-300 duration-500" : "opacity-0 duration-300",
                  )}
                >
                  <Button asChild variant="light">
                    <Link href={b.href}>{b.label}</Link>
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {(count > 1 || video) && (
        <div className="absolute inset-x-0 bottom-5 flex items-center justify-center gap-3 sm:bottom-8">
          {count > 1 && (
            <div className="flex items-center gap-1">
              {buttons.map((b, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setIndex(i)}
                  aria-label={`Show “${b.label}”`}
                  aria-current={i === index}
                  className="grid h-11 w-10 place-items-center"
                >
                  <span className="relative block h-px w-8 overflow-hidden bg-cream/35">
                    <span
                      key={`${index}-${playing}-${held}`}
                      className={cn(
                        "absolute inset-y-0 left-0 bg-cream",
                        i < index || (i === index && (!playing || held)) ? "w-full" : "w-0",
                        i === index && playing && !held && "animate-[op-progress_7s_linear_forwards]",
                      )}
                    />
                  </span>
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={() => setUserPlaying(!playing)}
            className="grid size-11 place-items-center rounded-full border border-cream/30 transition-colors hover:bg-cream/10"
            aria-label={playing ? "Pause movement" : "Play movement"}
          >
            {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
          </button>
        </div>
      )}
    </section>
  );
}
