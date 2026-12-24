"use client";

import Link from "next/link";
import { MediaImage } from "@/components/media/media-image";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "cn";
import type { NavItem } from "@/lib/nav";

/**
 * Desktop navigation with full-width mega-menu panels.
 * - Opens on hover (with a short intent delay) and on click/Enter/Space.
 * - Escape closes and returns focus to the trigger.
 * - Panels are real DOM (not portals) so tab order flows naturally.
 */
export function MegaMenu({
  items,
  onDark,
  onOpenChange,
}: {
  items: NavItem[];
  onDark: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    onOpenChange?.(open !== null);
  }, [open, onOpenChange]);
  const timer = useRef<number | null>(null);
  const triggers = useRef<Record<string, HTMLButtonElement | null>>({});

  const clear = () => {
    if (timer.current) window.clearTimeout(timer.current);
  };
  const openSoon = (label: string) => {
    clear();
    timer.current = window.setTimeout(() => setOpen(label), 120);
  };
  const closeSoon = useCallback(() => {
    clear();
    timer.current = window.setTimeout(() => setOpen(null), 180);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        triggers.current[open]?.focus();
        setOpen(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => clear, []);

  return (
    <nav aria-label="Main" onMouseLeave={closeSoon} onMouseEnter={clear}>
      <ul className="flex items-center justify-center gap-x-5 xl:gap-x-7">
        {items.map((item) => {
          const hasPanel = !!item.columns?.length;
          const isOpen = open === item.label;
          const panelId = `mega-${item.label.toLowerCase().replace(/\W+/g, "-")}`;
          const linkClass = cn(
            "relative inline-flex h-11 items-center text-[0.7rem] font-medium tracking-[0.16em] uppercase transition-colors",
            "after:absolute after:inset-x-0 after:bottom-2 after:h-px after:origin-left after:scale-x-0 after:bg-current after:transition-transform after:duration-500 after:ease-[var(--ease-lux)] hover:after:scale-x-100",
            isOpen && "after:scale-x-100",
            item.highlight && (onDark ? "text-champagne" : "text-brand-accent-text"),
          );
          return (
            <li key={item.label} onMouseEnter={() => (hasPanel ? openSoon(item.label) : closeSoon())}>
              {hasPanel ? (
                <button
                  ref={(el) => {
                    triggers.current[item.label] = el;
                  }}
                  type="button"
                  className={linkClass}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpen(isOpen ? null : item.label)}
                >
                  {item.label}
                </button>
              ) : (
                <Link href={item.href} className={linkClass}>
                  {item.label}
                </Link>
              )}

              {hasPanel && (
                <div
                  id={panelId}
                  hidden={!isOpen}
                  className="absolute inset-x-0 top-full border-t border-line bg-ivory text-ink shadow-[0_30px_60px_-30px_rgb(26_23_21/0.25)]"
                >
                  <div className="container-lux grid animate-in grid-cols-12 gap-8 py-10 duration-500 fade-in slide-in-from-top-1">
                    <div className="col-span-8 grid grid-cols-3 gap-8">
                      {item.columns!.map((col, ci) => (
                        <div key={ci}>
                          <p className="eyebrow mb-4 text-taupe-strong">{col.title}</p>
                          <ul className="space-y-2.5">
                            {col.links.map((l) => (
                              <li key={l.href}>
                                <Link href={l.href} className="link-lux text-sm text-ink" onClick={() => setOpen(null)}>
                                  {l.label}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                    <div className="col-span-4">
                      {item.promo ? (
                        <Link
                          href={item.promo.href}
                          onClick={() => setOpen(null)}
                          className="group/promo grain relative flex h-full min-h-56 flex-col justify-end overflow-hidden bg-[radial-gradient(120%_90%_at_80%_10%,#f3e4d6_0%,#e7d6c4_45%,#d8c2aa_100%)] p-7"
                        >
                          {item.promo.image && (
                            <>
                              <MediaImage
                                asset={item.promo.image}
                                fill
                                sizes="440px"
                                className="object-cover transition-transform duration-700 group-hover/promo:scale-[1.03]"
                              />
                              <span
                                aria-hidden="true"
                                className="absolute inset-0 bg-gradient-to-t from-cream/95 via-cream/50 to-transparent"
                              />
                            </>
                          )}
                          <span className="eyebrow relative text-taupe-strong">{item.promo.eyebrow}</span>
                          <span className="relative mt-2 font-serif text-3xl leading-tight font-light text-ink">
                            {item.promo.title}
                          </span>
                          <span className="relative mt-4 inline-flex items-center gap-2 text-[0.7rem] font-medium tracking-[0.16em] uppercase">
                            {item.promo.cta}
                            <ArrowRight className="size-3.5 transition-transform duration-500 group-hover/promo:translate-x-1" />
                          </span>
                        </Link>
                      ) : (
                        <Link
                          href={item.href}
                          onClick={() => setOpen(null)}
                          className="flex h-full min-h-56 items-end bg-sand p-7 font-serif text-3xl font-light"
                        >
                          Shop all {item.label.toLowerCase()}
                        </Link>
                      )}
                    </div>
                    <div className="col-span-12 border-t border-line pt-5">
                      <Link
                        href={item.href}
                        onClick={() => setOpen(null)}
                        className="inline-flex items-center gap-2 text-[0.7rem] font-medium tracking-[0.16em] uppercase"
                      >
                        Shop all {item.label} <ArrowRight className="size-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
