import { z } from "zod";
import { href, int, mediaAsset, optionalDate, requiredText, seoInput, slugField, text } from "@/lib/admin/fields";

/** Content forms (client-safe). */

const link = href.pipe(z.string().min(1, "Enter a link"));
export const linkInput = z.strictObject({ label: requiredText(60), href: link });
export const menuItemInput = z.strictObject({
  label: requiredText(40),
  href: link,
  highlight: z.boolean().default(false),
  columns: z
    .array(z.strictObject({ title: text(60), links: z.array(linkInput).max(20) }))
    .max(5)
    .default([]),
  promo: z
    .strictObject({
      eyebrow: text(40),
      title: text(100),
      href,
      cta: text(30),
      image: mediaAsset.nullable().default(null),
    })
    .nullable()
    .default(null),
});
export type MenuItem = z.output<typeof menuItemInput>;
export const footerColumnInput = z.strictObject({ title: requiredText(40), links: z.array(linkInput).max(15) });
export type FooterColumn = z.output<typeof footerColumnInput>;

export const announcementInput = z.strictObject({
  text: requiredText(120),
  href: href.default(""),
  active: z.boolean().default(true),
});

export const navigationInput = z.strictObject({
  main: z.array(menuItemInput).max(14),
  footer: z.array(footerColumnInput).max(5),
  announcements: z.array(announcementInput).max(8),
});
export type NavigationInput = z.input<typeof navigationInput>;

export const HOME_SECTIONS = {
  hero: "Hero slides",
  brand_marquee: "Brand ribbon",
  categories: "Shop by category tiles",
  promo_banners: "Promo banners",
  flash_sale: "Flash sale countdown",
  best_sellers: "Best sellers",
  ritual_edit: "The Ritual Edit (journal)",
  delivery_modes: "Ready to dispatch / Pre-order",
  new_arrivals: "New arrivals",
  trust: "Why ONE PLUSH",
  brand_grid: "Brands grid",
  newsletter: "Newsletter",
} as const;
export type HomeSectionKey = keyof typeof HOME_SECTIONS;
export const DEFAULT_HOME = Object.keys(HOME_SECTIONS) as HomeSectionKey[];

export const homeInput = z.strictObject({
  sections: z
    .array(z.strictObject({ key: z.enum(DEFAULT_HOME as [HomeSectionKey, ...HomeSectionKey[]]), visible: z.boolean() }))
    .max(20)
    .refine((s) => new Set(s.map((x) => x.key)).size === s.length, "Each section once"),
  tagline: requiredText(120),
});

export const BANNER_PLACEMENTS = { hero: "Home hero slide", home_promo: "Home promo banner", popup: "Pop-up" } as const;
export const bannerInput = z.strictObject({
  placement: z.enum(["hero", "home_promo", "popup"]),
  name: requiredText(80, "Give it a name (only staff see it)"),
  eyebrow: text(60).default(""),
  title: text(140).default(""),
  body: text(400).default(""),
  ctas: z.array(linkInput).max(2).default([]),
  imageDesktop: mediaAsset.nullable().default(null),
  imageMobile: mediaAsset.nullable().default(null),
  videoUrl: z
    .string()
    .trim()
    .max(500)
    .refine(
      (v) => v === "" || /^https:\/\/[^\s]+\.(mp4|webm)(\?.*)?$/i.test(v),
      "Use an https link to an .mp4 or .webm file",
    )
    .default(""),
  videoPoster: mediaAsset.nullable().default(null),
  popup: z
    .strictObject({ frequencyDays: int(0, 365), delaySeconds: int(0, 120), collectEmail: z.boolean() })
    .default({ frequencyDays: 7, delaySeconds: 8, collectEmail: true }),
  startsAt: optionalDate.default(null),
  endsAt: optionalDate.default(null),
  position: int(0, 999).default(0),
  active: z.boolean().default(true),
});
export type BannerInput = z.input<typeof bannerInput>;

export const pageInput = z.strictObject({
  slug: slugField,
  title: requiredText(120, "Enter a title"),
  body: z.string().max(100_000).default(""),
  faqs: z
    .array(z.strictObject({ q: requiredText(300), a: requiredText(3000) }))
    .max(80)
    .default([]),
  status: z.enum(["draft", "published"]),
  seo: seoInput.default({ title: "", description: "", noindex: false }),
});
export type PageInput = z.input<typeof pageInput>;

export const postInput = z.strictObject({
  slug: slugField,
  title: requiredText(160, "Enter a title"),
  excerpt: text(300).default(""),
  cover: mediaAsset.nullable().default(null),
  body: z.string().max(100_000).default(""),
  tags: z
    .array(text(40).pipe(z.string().min(1)))
    .max(15)
    .default([]),
  relatedProducts: z.array(slugField).max(12).default([]),
  status: z.enum(["draft", "published"]),
  publishedAt: optionalDate.default(null),
  seo: seoInput.default({ title: "", description: "", noindex: false }),
});
export type PostInput = z.input<typeof postInput>;

export const contactInput = z.strictObject({
  name: requiredText(80, "Please enter your name"),
  email: z.email("Please enter a valid email address.").max(254).trim().toLowerCase(),
  phone: text(20).default(""),
  topic: z.enum(["order", "product", "pre-order", "wholesale", "other"]).catch("other"),
  message: z.string().trim().min(10, "Please write a little more").max(3000),
  turnstileToken: z.string().max(4096).optional(),
});
