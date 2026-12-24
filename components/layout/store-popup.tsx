"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { RichTitle } from "@/components/content/rich-title";
import { MediaImage } from "@/components/media/media-image";
import { NewsletterForm } from "@/components/store/newsletter-form";
import type { BannerView } from "@/lib/content/site";

const QUIET = /^\/(checkout|cart|order|account|admin)/;

/**
 * Admin pop-up (Content → Banners & pop-ups). Shows once per visitor every N days,
 * after a delay, never on checkout/account pages. Native <dialog>: focus stays
 * inside and Escape closes it.
 */
export function StorePopup({ banner }: { banner: BannerView | null }) {
  const ref = useRef<HTMLDialogElement>(null);
  const path = usePathname();
  const [shown, setShown] = useState(false);
  const key = banner ? `op-popup-${banner.id}` : "";

  useEffect(() => {
    if (!banner?.popup || shown || QUIET.test(path)) return;
    let seen = 0;
    try {
      seen = Number(localStorage.getItem(key) ?? 0);
    } catch {}
    const days = banner.popup.frequencyDays;
    if (seen && (days === 0 ? false : Date.now() - seen < days * 86_400_000)) return;
    const t = window.setTimeout(() => {
      if (document.querySelector("dialog[open]")) return;
      ref.current?.showModal();
      setShown(true);
      try {
        localStorage.setItem(key, String(Date.now()));
      } catch {}
    }, banner.popup.delaySeconds * 1000);
    return () => window.clearTimeout(t);
  }, [banner, key, path, shown]);

  if (!banner?.popup) return null;
  const close = () => ref.current?.close();
  return (
    <dialog
      ref={ref}
      aria-labelledby="popup-title"
      onClick={(e) => e.target === ref.current && close()}
      className="m-auto w-[min(92vw,44rem)] max-w-none bg-cream p-0 text-ink backdrop:bg-ink/50 backdrop:backdrop-blur-[2px]"
    >
      <div className={banner.imageDesktop ? "grid sm:grid-cols-2" : ""}>
        {banner.imageDesktop && (
          <div className="relative hidden aspect-[4/5] bg-sand sm:block">
            <MediaImage asset={banner.imageDesktop} fill sizes="352px" className="object-cover" />
          </div>
        )}
        <div className="relative flex flex-col justify-center p-8 sm:p-10">
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="absolute top-2 right-2 grid size-11 place-items-center hover:opacity-70"
          >
            <X className="size-4" />
          </button>
          {banner.eyebrow && <p className="eyebrow text-taupe-strong">{banner.eyebrow}</p>}
          <h2
            id="popup-title"
            className="mt-3 font-serif text-3xl leading-tight font-light [&_em]:text-brand-accent-text"
          >
            <RichTitle text={banner.title || "Join The One Plush Circle"} />
          </h2>
          {banner.body && <p className="mt-3 text-sm leading-relaxed text-taupe-strong">{banner.body}</p>}
          {banner.popup.collectEmail && (
            <div className="mt-6">
              <NewsletterForm id="popup-newsletter" source="popup" />
            </div>
          )}
          {banner.ctas[0] && (
            <Link
              href={banner.ctas[0].href}
              onClick={close}
              className="mt-6 text-[0.7rem] font-medium tracking-[0.16em] uppercase underline underline-offset-4"
            >
              {banner.ctas[0].label}
            </Link>
          )}
        </div>
      </div>
    </dialog>
  );
}
