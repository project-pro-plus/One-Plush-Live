import { SITE_URL } from "@/lib/config/app";
/**
 * Store settings — SEED DEFAULTS.
 *
 * In Phase 2 these values are written to the `Setting` singleton in MongoDB by
 * the seed script, and from Phase 11 they are edited in Admin → Settings.
 * Components read them through `getSiteSettings()` so that switch-over is a
 * one-line change (the function will read from the DB, cached with a tag).
 */

export type SiteSettings = {
  name: string;
  domain: string;
  url: string;
  email: string;
  phone: {
    /** How the number is shown to people. */
    display: string;
    /** E.164 for tel: links. */
    e164: string;
    /** Digits only, for wa.me links. */
    whatsapp: string;
  };
  location: {
    mapUrl: string;
    /** Street address — set by the client in Admin → Settings (not yet supplied). */
    address: string | null;
    hours: string;
  };
  tagline: string;
  /** Heritage line — shown ONLY in the footer and on the About page. */
  heritage: { short: string; long: string };
  currency: "LKR";
  freeDeliveryThreshold: number;
  preOrderEtaWorkingDays: number;
  readyToDispatchDays: string;
  announcements: { text: string; href?: string }[];
  social: { instagram?: string; facebook?: string; tiktok?: string; youtube?: string };
};

const defaults: SiteSettings = {
  name: "ONE PLUSH",
  domain: "oneplush.lk",
  url: SITE_URL,
  email: "hello@oneplush.lk",
  phone: {
    display: "077 757 7576",
    e164: "+94777577576",
    whatsapp: "94777577576",
  },
  location: {
    mapUrl: "https://maps.app.goo.gl/ttGXZgBHSRkbLQrj8",
    address: null,
    hours: "Monday – Saturday, 9.00am – 6.00pm",
  },
  tagline: "Sri Lanka – Nature’s Finest Masterpiece!",
  // Spelling "Srina Palace" confirmed by the client (2026-12-22).
  heritage: {
    short: "a collection from Srina Palace",
    long: "ONE PLUSH is a collection from Srina Palace",
  },
  currency: "LKR",
  freeDeliveryThreshold: 15000,
  preOrderEtaWorkingDays: 12,
  readyToDispatchDays: "1–3 working days",
  announcements: [
    { text: "Free island-wide delivery over Rs. 15,000", href: "/delivery" },
    { text: "100% authentic — imported directly from the brands", href: "/authenticity" },
    { text: "Pre-order the latest launches · ~12 working days", href: "/pre-order" },
    { text: "Beauty concierge on WhatsApp · 077 757 7576", href: "https://wa.me/94777577576" },
  ],
  // Social profile URLs not supplied yet — icons only render for links that are set.
  social: {},
};

/** Single access point for store settings (DB-backed from Phase 2). */
export function getSiteSettings(): SiteSettings {
  return defaults;
}

export function whatsappLink(message?: string) {
  const { phone } = getSiteSettings();
  const base = `https://wa.me/${phone.whatsapp}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}
