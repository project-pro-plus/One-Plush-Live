/**
 * Fixed, non-secret settings. `.env` holds only secret keys and email addresses;
 * everything else lives here. (The practice and test servers in scripts/ override a
 * few of these — address, database, PayHere mode — through their own process env.)
 */
const PROD = process.env.NODE_ENV === "production";

/** Public address of the shop: links in emails, canonical URLs, PayHere return links. */
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || (PROD ? "https://oneplush.lk" : "http://localhost:3000");

/** MongoDB database name (the cluster itself is MONGODB_URI in .env). */
export const dbName = () => process.env.MONGODB_DB || "One-Plush";

/**
 * Public address of the pictures bucket (oneplush-media). Images are stored by key only,
 * so changing this moves every picture at once.
 * TEMPORARY while oneplush.lk is not live yet; at launch change it to "https://media.oneplush.lk".
 */
export const MEDIA_PUBLIC_URL = "https://oneplush-media.tenxcreative.com";

/** Cloudflare R2 buckets: public pictures (served at media.oneplush.lk) and private raw uploads. */
export const R2_PUBLIC_BUCKET = "oneplush-media";
export const R2_INCOMING_BUCKET = "oneplush-incoming";

/** PayHere: real payments on the live site, PayHere's test system everywhere else. */
export const payhereLive = () =>
  process.env.PAYHERE_MODE ? process.env.PAYHERE_MODE.trim() === "live" : PROD && process.env.VERCEL_ENV !== "preview";

/** Gmail / Google Workspace sending (used when there is no Resend key). */
export const SMTP_HOST = "smtp.gmail.com";
export const SMTP_PORT = 465;

/** If not empty, only these IP addresses can open /admin (sign-in is still required). */
export const ADMIN_IP_ALLOWLIST: string[] = [];

/** Analytics — empty = off. They load only after the visitor accepts cookies. */
export const GA_ID = ""; // Google Analytics 4, e.g. "G-ABC123XYZ"
export const META_PIXEL_ID = ""; // Meta (Facebook) pixel, e.g. "1234567890"
