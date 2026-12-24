import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { z } from "zod";
import { getSiteSettings, type SiteSettings } from "@/lib/config/site";
import { DEFAULT_HOME, footerColumnInput, menuItemInput, type HomeSectionKey } from "@/lib/content/schemas";
import { TAGS } from "@/lib/catalog/tags";
import { connectDb, isDbConfigured } from "@/lib/db/connect";
import { toAsset, type ImageRef } from "@/lib/media/ref";
import { mediaSrc, type MediaAsset } from "@/lib/media/url";
import { footerNav, mainNav, type NavColumn, type NavItem } from "@/lib/nav";
import { Banner, Setting } from "@/models/Content";

export type StoreContent = {
  settings: SiteSettings;
  nav: NavItem[];
  footer: NavColumn[];
  home: { key: HomeSectionKey; visible: boolean }[];
};

const fallbackHome = DEFAULT_HOME.map((key) => ({ key, visible: true }));

/**
 * Store details, menus and home layout as edited in the admin, merged over the
 * built-in defaults (so the site still works on a fresh database).
 * Cached; the admin refreshes it with updateTag(TAGS.settings).
 */
export async function getStoreContent(): Promise<StoreContent> {
  "use cache";
  cacheTag(TAGS.settings, TAGS.content);
  cacheLife("days");
  const d = getSiteSettings();
  if (!isDbConfigured()) return { settings: d, nav: mainNav, footer: footerNav, home: fallbackHome };
  await connectDb();
  const s = await Setting.findById("store").lean();
  if (!s) return { settings: d, nav: mainNav, footer: footerNav, home: fallbackHome };
  const or = <T>(v: T | null | undefined, f: T) => (v === undefined || v === null || v === "" ? f : v);
  const settings: SiteSettings = {
    ...d,
    name: or(s.store?.name, d.name),
    email: or(s.store?.email, d.email),
    phone: {
      display: or(s.store?.phoneDisplay, d.phone.display),
      e164: or(s.store?.phoneE164, d.phone.e164),
      whatsapp: or(s.store?.whatsapp, d.phone.whatsapp),
    },
    location: {
      mapUrl: or(s.store?.mapUrl, d.location.mapUrl),
      address: s.store?.address || d.location.address,
      hours: or(s.store?.hours, d.location.hours),
    },
    tagline: or(s.branding?.tagline, d.tagline),
    heritage: {
      short: or(s.branding?.heritageShort, d.heritage.short),
      long: or(s.branding?.heritageLong, d.heritage.long),
    },
    freeDeliveryThreshold:
      s.delivery?.freeThresholdCents != null ? s.delivery.freeThresholdCents / 100 : d.freeDeliveryThreshold,
    preOrderEtaWorkingDays: or(s.delivery?.preOrderEtaDays, d.preOrderEtaWorkingDays),
    readyToDispatchDays: or(s.delivery?.readyToDispatchDays, d.readyToDispatchDays),
    announcements: s.announcements?.length
      ? s.announcements
          .filter((a) => a.active !== false && a.text)
          .map((a) => ({ text: a.text!, ...(a.href ? { href: a.href } : {}) }))
      : d.announcements,
    social: Object.fromEntries(
      Object.entries(s.store?.social ?? {}).filter(([, v]) => typeof v === "string" && v),
    ) as SiteSettings["social"],
  };
  const main = z.array(menuItemInput).safeParse(s.menus?.main);
  const footer = z.array(footerColumnInput).safeParse(s.menus?.footer);
  const saved = (s.homeSections ?? [])
    .map((h) => ({ key: h.key as HomeSectionKey, visible: h.visible, position: h.position }))
    .filter((h) => DEFAULT_HOME.includes(h.key));
  const home = saved.length
    ? [
        ...saved
          .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
          .map((h) => ({ key: h.key, visible: h.visible !== false })),
        ...DEFAULT_HOME.filter((k) => !saved.some((h) => h.key === k)).map((key) => ({ key, visible: true })),
      ]
    : fallbackHome;
  return {
    settings,
    nav:
      main.success && main.data.length
        ? main.data.map((m) => ({
            label: m.label,
            href: m.href,
            highlight: m.highlight || undefined,
            columns: m.columns.length ? m.columns : undefined,
            promo: m.promo?.title
              ? {
                  eyebrow: m.promo.eyebrow,
                  title: m.promo.title,
                  href: m.promo.href || m.href,
                  cta: m.promo.cta || "Shop now",
                  image: m.promo.image as MediaAsset | null,
                }
              : undefined,
          }))
        : mainNav,
    footer: footer.success && footer.data.length ? footer.data : footerNav,
    home,
  };
}

export type BannerView = {
  id: string;
  eyebrow: string;
  title: string;
  body: string;
  ctas: { label: string; href: string }[];
  imageDesktop: MediaAsset | null;
  imageMobile: MediaAsset | null;
  video: { src: string; poster: MediaAsset | null } | null;
  popup: { frequencyDays: number; delaySeconds: number; collectEmail: boolean } | null;
};

/** Active banners for one placement, inside their start/end dates (checked every few minutes). */
export async function getBanners(placement: "hero" | "home_promo" | "popup"): Promise<BannerView[]> {
  "use cache";
  cacheTag(TAGS.content);
  cacheLife("minutes");
  if (!isDbConfigured()) return [];
  await connectDb();
  const now = Date.now();
  const list = await Banner.find({ placement, active: true }).sort({ position: 1, createdAt: 1 }).lean();
  return list
    .filter((b) => (!b.startsAt || +b.startsAt <= now) && (!b.endsAt || +b.endsAt > now))
    .map((b) => ({
      id: String(b._id),
      eyebrow: b.eyebrow ?? "",
      title: b.title ?? "",
      body: b.body ?? "",
      ctas: (b.ctas ?? []).filter((c) => c.label && c.href).map((c) => ({ label: c.label!, href: c.href! })),
      imageDesktop: toAsset(b.imageDesktop as ImageRef | undefined),
      imageMobile: toAsset(b.imageMobile as ImageRef | undefined),
      video: b.video?.url ? { src: b.video.url, poster: toAsset(b.video.poster as ImageRef | undefined) } : null,
      popup:
        placement === "popup"
          ? {
              frequencyDays: b.popup?.frequencyDays ?? 7,
              delaySeconds: b.popup?.delaySeconds ?? 8,
              collectEmail: b.popup?.collectEmail ?? true,
            }
          : null,
    }));
}

export type SeoDefaults = {
  title: string | null;
  description: string | null;
  ogImage: { url: string; width: number; height: number } | null;
};

/** Default title, description and share picture from Admin → Settings → SEO (blank = built-in). */
export async function getSeoDefaults(): Promise<SeoDefaults> {
  "use cache";
  cacheTag(TAGS.settings);
  cacheLife("days");
  if (!isDbConfigured()) return { title: null, description: null, ogImage: null };
  await connectDb();
  const s = await Setting.findById("store").select("seo").lean();
  const a = toAsset(s?.seo?.ogImage as ImageRef | undefined);
  const w = a ? Math.max(...a.widths) : 0;
  return {
    title: s?.seo?.defaultTitle || null,
    description: s?.seo?.defaultDescription || null,
    ogImage: a ? { url: mediaSrc(a), width: w, height: Math.round((w * a.height) / a.width) } : null,
  };
}
