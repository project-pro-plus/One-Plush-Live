/**
 * Fixed, non-secret settings. `.env` holds only secret keys and email addresses;
 * everything else lives here. (The practice and test servers in scripts/ override a
 * few of these — address, database, PayHere mode — through their own process env.)
 */
const PROD = process.env.NODE_ENV === "production";

/** Public address of the shop: links in emails, canonical URLs, PayHere return links. */
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || (PROD ? "https://oneplush.lk" : "http://localhost:3000");

/**
 * Both domains are served by the same Vercel deployment. SITE_URL (links in emails, PayHere,
 * canonical URLs) is the dev address while NEXT_PUBLIC_SITE_URL says so, and oneplush.lk once
 * that variable is removed or changed at launch.
 */
const IS_ONEPLUSH_LK = /(^|\.)oneplush\.lk$/.test(new URL(SITE_URL).hostname);

/** MongoDB database name (the cluster itself is MONGODB_URI in .env). */
export const dbName = () => process.env.MONGODB_DB || "One-Plush";

/**
 * Public address of the pictures bucket (oneplush-media). Both addresses are connected to the
 * same bucket (R2 → Custom Domains), so every picture shows on both sites. Images are stored by
 * key only, so the address can change without touching any data.
 */
export const MEDIA_PUBLIC_URL = IS_ONEPLUSH_LK
  ? "https://media.oneplush.lk" // the live shop
  : "https://oneplush-media.tenxcreative.com"; // the dev site and local development

/**
 * One Cloudflare R2 bucket. Finished WebP pictures are served from it at MEDIA_PUBLIC_URL;
 * raw uploads land in its "incoming/" folder under random names, are deleted as soon as they
 * are processed (docs/IMAGE-GUIDE.md).
 */
export const R2_PUBLIC_BUCKET = "oneplush-media";
export const R2_INCOMING_BUCKET = R2_PUBLIC_BUCKET;

/** PayHere: real payments only when the shop's address is oneplush.lk; PayHere's test system otherwise. */
export const payhereLive = () =>
  process.env.PAYHERE_MODE ? process.env.PAYHERE_MODE.trim() === "live" : PROD && IS_ONEPLUSH_LK;

/** Gmail / Google Workspace sending (used when there is no Resend key). */
export const SMTP_HOST = "smtp.gmail.com";
export const SMTP_PORT = 465;

/** If not empty, only these IP addresses can open /admin (sign-in is still required). */
export const ADMIN_IP_ALLOWLIST: string[] = [];

/** Analytics — empty = off. They load only after the visitor accepts cookies. */
export const GA_ID = ""; // Google Analytics 4, e.g. "G-ABC123XYZ"
export const META_PIXEL_ID = ""; // Meta (Facebook) pixel, e.g. "1234567890"
