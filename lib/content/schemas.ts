import { z } from "zod";
import { href, int, mediaAsset, optionalDate, requiredText, seoInput, slugField, text } from "@/lib/admin/fields";
import { HERO_BUTTONS } from "@/lib/content/hero";
import { VIDEO_KEY } from "@/lib/media/video";

/** Content forms (client-safe). */

const link = href.pipe(z.string().min(1, "Enter a link"));
export const linkInput = z.strictObject({ label: requiredText(60), href: link });
/** Admins change only the wording and order of the main menu; `href` says which item of lib/nav.ts it is. */
export const menuItemInput = z.strictObject({ label: requiredText(40), href: link });
/** The same for the footer; `key` says which column of lib/nav.ts it is. */
export const footerColumnInput = z.strictObject({
  key: z.string().min(1).max(40),
  title: requiredText(40),
  links: z.array(linkInput).max(30),
});

export const announcementInput = z.strictObject({
  text: requiredText(120),
  href: href.default(""),
  active: z.boolean().default(true),
});

export const navigationInput = z.strictObject({
  main: z
    .array(menuItemInput)
    .max(30)
    .superRefine((items, ctx) => {
      const seen = new Set<string>();
      items.forEach((m, i) => {
        const key = m.label.toLowerCase();
        if (seen.has(key)) ctx.addIssue({ code: "custom", path: [i, "label"], message: "Another item has this label" });
        seen.add(key);
      });
    }),
  footer: z.array(footerColumnInput).max(10),
  announcements: z.array(announcementInput).max(8),
});
export type NavigationInput = z.input<typeof navigationInput>;

export const HOME_SECTIONS = {
  hero: "Home hero",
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

export const BANNER_PLACEMENTS = { home_promo: "Home promo banner", popup: "Pop-up" } as const;
/** The home hero: one text, one background, up to three buttons. */
export const heroInput = z.strictObject({
  eyebrow: text(60).default(""),
  title: requiredText(140, "Enter the hero text"),
  body: text(400).default(""),
  ctas: z
    .array(z.strictObject({ label: requiredText(30, "Enter the button text"), href: link }))
    .min(1, "Add at least one button")
    .max(HERO_BUTTONS),
  imageDesktop: mediaAsset.nullable().default(null),
  imageMobile: mediaAsset.nullable().default(null),
  videoUrl: z
    .string()
    .trim()
    .max(500)
    .refine(
      (v) => v === "" || VIDEO_KEY.test(v) || /^https:\/\/[^\s]+\.(mp4|webm)(\?.*)?$/i.test(v),
      "Upload an MP4 or WebM video",
    )
    .default(""),
  videoPoster: mediaAsset.nullable().default(null),
});
export type HeroInput = z.input<typeof heroInput>;

export const bannerInput = z.strictObject({
  placement: z.enum(["home_promo", "popup"]),
  name: requiredText(80, "Give it a name (only staff see it)"),
  eyebrow: text(60).default(""),
  title: text(140).default(""),
  body: text(400).default(""),
  ctas: z.array(linkInput).max(2).default([]),
  imageDesktop: mediaAsset.nullable().default(null),
  imageMobile: mediaAsset.nullable().default(null),
  popup: z
    .strictObject({ frequencyDays: int(0, 365), delaySeconds: int(0, 120), collectEmail: z.boolean() })
    .default({ frequencyDays: 7, delaySeconds: 8, collectEmail: true }),
  startsAt: optionalDate.default(null),
  endsAt: optionalDate.default(null),
  position: int(0, 999).default(0),
  active: z.boolean().default(true),
});
export type BannerInput = z.input<typeof bannerInput>;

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
