"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

type Message = { text: string; href?: string };

/** Rotating promo messages (Admin → CMS → Announcement bar). Pauses on hover/focus. */
export function AnnouncementBar({ messages }: { messages: Message[] }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = messages.length;

  useEffect(() => {
    if (paused || count < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => setI((n) => (n + 1) % count), 5000);
    return () => window.clearInterval(t);
  }, [paused, count]);

  if (!count) return null;
  const msg = messages[i];
  const step = (d: number) => setI((n) => (n + d + count) % count);

  return (
    <div
      className="relative z-50 bg-promo text-promo-foreground"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="container-lux flex h-11 items-center justify-between gap-1 sm:h-9">
        <button
          type="button"
          onClick={() => step(-1)}
          aria-label="Previous announcement"
          className="grid size-8 place-items-center opacity-70 transition-opacity hover:opacity-100"
        >
          <ChevronLeft className="size-3.5" />
        </button>
        <p
          aria-live="polite"
          className="line-clamp-2 min-w-0 flex-1 text-center text-[0.625rem] leading-snug font-medium tracking-[0.12em] text-balance uppercase sm:text-[0.65rem] sm:tracking-[0.2em]"
        >
          <span key={i} className="inline-block animate-in duration-700 fade-in">
            {msg.href ? (
              <Link href={msg.href} className="link-lux">
                {msg.text}
              </Link>
            ) : (
              msg.text
            )}
          </span>
        </p>
        <button
          type="button"
          onClick={() => step(1)}
          aria-label="Next announcement"
          className="grid size-8 place-items-center opacity-70 transition-opacity hover:opacity-100"
        >
          <ChevronRight className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
