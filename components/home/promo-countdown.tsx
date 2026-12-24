"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

type Parts = { d: number; h: number; m: number; s: number };

function diff(endsAt: number): Parts | null {
  const ms = endsAt - Date.now();
  if (ms <= 0) return null;
  const s = Math.floor(ms / 1000);
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

/**
 * Flash-sale band with live countdown (Admin → Promotions → Flash sales).
 * The clock is only read in effects (never during render) so the band can be
 * prerendered; the server is still the authority on whether the sale is live.
 */
export function PromoCountdown({
  eyebrow,
  title,
  body,
  endsAt,
  cta,
}: {
  eyebrow: string;
  title: React.ReactNode;
  body: string;
  endsAt: string;
  cta: { label: string; href: string };
}) {
  const end = new Date(endsAt).getTime();
  const [parts, setParts] = useState<Parts | null | undefined>(undefined);

  useEffect(() => {
    const tick = () => setParts(diff(end));
    tick();
    const t = window.setInterval(tick, 1000);
    return () => window.clearInterval(t);
  }, [end]);

  if (parts === null) return null; // sale ended

  const cells: [keyof Parts, string][] = [
    ["d", "Days"],
    ["h", "Hours"],
    ["m", "Minutes"],
    ["s", "Seconds"],
  ];

  return (
    <section
      aria-label="Limited-time offer"
      className="grain grain-light relative overflow-hidden bg-promo text-promo-foreground"
    >
      <div
        className="pointer-events-none absolute -top-1/2 -right-1/4 h-[200%] w-[70%] rounded-full bg-[radial-gradient(closest-side,rgb(201_169_110/0.22),transparent)]"
        aria-hidden="true"
      />
      <div className="container-lux relative grid items-center gap-10 py-16 sm:py-20 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <p className="eyebrow text-champagne">{eyebrow}</p>
          <h2 className="display mt-4 text-[clamp(2rem,4.5vw,3.5rem)] leading-[1.05] [&_em]:text-champagne">{title}</h2>
          <p className="mt-5 max-w-lg text-[0.95rem] leading-relaxed opacity-80">{body}</p>
          <Button asChild variant="light" className="mt-8">
            <Link href={cta.href}>{cta.label}</Link>
          </Button>
        </div>
        <div>
          <p className="eyebrow mb-4 opacity-70">Ends in</p>
          <div role="timer" aria-live="off" className="grid grid-cols-4 gap-2 sm:gap-3">
            {cells.map(([k, label]) => (
              <div key={k} className="border border-current/20 px-2 py-4 text-center sm:py-6">
                <span className="block font-serif text-4xl font-light tabular-nums sm:text-6xl">
                  {parts ? String(parts[k]).padStart(2, "0") : "––"}
                </span>
                <span className="mt-1 block text-[0.6rem] font-medium tracking-[0.2em] uppercase opacity-70">
                  {label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
