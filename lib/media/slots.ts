/**
 * UPLOAD SLOTS — the single source of truth for every place an image can be
 * uploaded: its aspect ratio, recommended/minimum size, how it is cropped and
 * which WebP widths are generated.
 *
 * The admin uploader shows this guidance at every upload point, the server
 * enforces it, and docs/IMAGE-GUIDE.md is the human-readable copy.
 *
 * Shared by client and server — keep this file free of Node-only imports.
 */

/** Every width the pipeline can generate. Matches next.config deviceSizes + imageSizes (12A.1). */
export const MEDIA_WIDTHS = [128, 384, 640, 828, 1080, 1440, 1920] as const;

export type SlotId =
  | "product"
  | "shade-swatch"
  | "hero-desktop"
  | "hero-mobile"
  | "category-tile"
  | "category-banner"
  | "brand-logo"
  | "brand-banner"
  | "promo-banner"
  | "flash-sale"
  | "menu-promo"
  | "editorial"
  | "post-cover"
  | "review-photo"
  | "og-image"
  | "video-poster";

export type UploadSlot = {
  id: SlotId;
  /** Shown to staff above the drop zone. */
  label: string;
  /** Where it appears on the site — helps staff pick the right photo. */
  usedFor: string;
  /** Aspect ratio as [width, height], e.g. [4, 5]. `null` = keep the original shape (logos, reviews). */
  ratio: [number, number] | null;
  /** How the ratio is described to staff, e.g. "4:5 portrait". */
  ratioLabel: string;
  /** Ideal upload size in px. */
  recommended: { width: number; height: number };
  /** Below this the image looks soft on large screens → warning (still accepted). */
  minimum: { width: number; height: number };
  /**
   * cover   = centre-crop to the exact ratio (product photos, banners …)
   * contain = never crop, only shrink to fit inside `recommended` (logos, review photos)
   */
  fit: "cover" | "contain";
  /** Largest WebP width generated. */
  maxWidth: number;
  /** WebP quality. 85 for hero + product (brief: high quality), 80 elsewhere, 90 for logos (fine edges). */
  quality: number;
  /** Keep transparency (logos). */
  alpha: boolean;
  /** R2 folder. */
  folder: string;
  /** Extra tips shown under the guide. */
  tips: string[];
  /** May several images be uploaded at once into this slot? */
  multiple: boolean;
};

const PHOTO_TIPS = ["JPG, PNG or WebP — converted to WebP automatically", "Max 20 MB; under 10 MB is ideal"];

export const UPLOAD_SLOTS: Record<SlotId, UploadSlot> = {
  product: {
    id: "product",
    label: "Product gallery image",
    usedFor: "Product cards, product page gallery, cart, search results",
    ratio: [4, 5],
    ratioLabel: "4:5 portrait",
    recommended: { width: 1600, height: 2000 },
    minimum: { width: 1080, height: 1350 },
    fit: "cover",
    maxWidth: 1920,
    quality: 85,
    alpha: false,
    folder: "products",
    tips: [
      "Product centred with even space around it — the edges may be trimmed on small cards",
      "First image = main photo; the second shows on hover",
      "Plain or softly textured background, same lighting across the range",
      ...PHOTO_TIPS,
    ],
    multiple: true,
  },
  "shade-swatch": {
    id: "shade-swatch",
    label: "Shade swatch",
    usedFor: "Round shade selector on the product page and cards",
    ratio: [1, 1],
    ratioLabel: "1:1 square",
    recommended: { width: 400, height: 400 },
    minimum: { width: 160, height: 160 },
    fit: "cover",
    maxWidth: 384,
    quality: 80,
    alpha: false,
    folder: "swatches",
    tips: ["A close-up of the product texture/colour filling the whole frame", ...PHOTO_TIPS],
    multiple: false,
  },
  "hero-desktop": {
    id: "hero-desktop",
    label: "Home hero — desktop & tablet",
    usedFor: "Full-width home page hero on screens 768px and wider",
    ratio: [16, 9],
    ratioLabel: "16:9 landscape",
    recommended: { width: 2400, height: 1350 },
    minimum: { width: 1920, height: 1080 },
    fit: "cover",
    maxWidth: 1920,
    quality: 85,
    alpha: false,
    folder: "hero",
    tips: [
      "Keep the middle calm — the headline and button sit there",
      "Upload a separate 4:5 mobile image as well, so nothing important is cropped on phones",
      ...PHOTO_TIPS,
    ],
    multiple: false,
  },
  "hero-mobile": {
    id: "hero-mobile",
    label: "Home hero — phone",
    usedFor: "Home page hero on phones (under 768px)",
    ratio: [4, 5],
    ratioLabel: "4:5 portrait",
    recommended: { width: 1080, height: 1350 },
    minimum: { width: 828, height: 1035 },
    fit: "cover",
    maxWidth: 1080,
    quality: 85,
    alpha: false,
    folder: "hero",
    tips: ["Keep the middle calm — the headline and button sit there on phones", ...PHOTO_TIPS],
    multiple: false,
  },
  "category-tile": {
    id: "category-tile",
    label: "Category tile",
    usedFor: "“Shop by category” tiles on the home page",
    ratio: [3, 4],
    ratioLabel: "3:4 portrait",
    recommended: { width: 1200, height: 1600 },
    minimum: { width: 828, height: 1104 },
    fit: "cover",
    maxWidth: 1080,
    quality: 80,
    alpha: false,
    folder: "categories",
    tips: ["One hero product or texture, centred", ...PHOTO_TIPS],
    multiple: false,
  },
  "category-banner": {
    id: "category-banner",
    label: "Category page banner",
    usedFor: "Wide banner at the top of a category listing page",
    ratio: [21, 9],
    ratioLabel: "21:9 wide",
    recommended: { width: 2400, height: 1029 },
    minimum: { width: 1920, height: 823 },
    fit: "cover",
    maxWidth: 1920,
    quality: 80,
    alpha: false,
    folder: "categories",
    tips: ["Keep important details in the middle third — the sides are trimmed on phones", ...PHOTO_TIPS],
    multiple: false,
  },
  "brand-logo": {
    id: "brand-logo",
    label: "Brand logo",
    usedFor: "Brand marquee, Brands A–Z, brand page header",
    ratio: null,
    ratioLabel: "Any shape — not cropped (fits inside 5:2)",
    recommended: { width: 1000, height: 400 },
    minimum: { width: 400, height: 160 },
    fit: "contain",
    maxWidth: 640,
    quality: 90,
    alpha: true,
    folder: "brands",
    tips: [
      "Transparent PNG or WebP, logo only, trimmed close to the edges",
      "Dark logo version (it sits on the cream background)",
      "SVG is not accepted for security reasons — export a PNG",
    ],
    multiple: false,
  },
  "brand-banner": {
    id: "brand-banner",
    label: "Brand page banner",
    usedFor: "Wide banner at the top of a brand page",
    ratio: [21, 9],
    ratioLabel: "21:9 wide",
    recommended: { width: 2400, height: 1029 },
    minimum: { width: 1920, height: 823 },
    fit: "cover",
    maxWidth: 1920,
    quality: 80,
    alpha: false,
    folder: "brands",
    tips: ["Keep important details in the middle third — the sides are trimmed on phones", ...PHOTO_TIPS],
    multiple: false,
  },
  "promo-banner": {
    id: "promo-banner",
    label: "Promotion banner",
    usedFor: "Offers page and in-page promotion banners",
    ratio: [3, 1],
    ratioLabel: "3:1 wide",
    recommended: { width: 2400, height: 800 },
    minimum: { width: 1440, height: 480 },
    fit: "cover",
    maxWidth: 1920,
    quality: 80,
    alpha: false,
    folder: "promotions",
    tips: ["Don’t bake text into the image — add the headline in the banner fields instead", ...PHOTO_TIPS],
    multiple: false,
  },
  "flash-sale": {
    id: "flash-sale",
    label: "Flash sale banner",
    usedFor: "Picture beside the countdown in the home page flash sale",
    ratio: [4, 3],
    ratioLabel: "4:3 landscape",
    recommended: { width: 1600, height: 1200 },
    minimum: { width: 1080, height: 810 },
    fit: "cover",
    maxWidth: 1440,
    quality: 80,
    alpha: false,
    folder: "promotions",
    tips: ["Don’t bake text into the image — the title and countdown sit beside it", ...PHOTO_TIPS],
    multiple: false,
  },
  "menu-promo": {
    id: "menu-promo",
    label: "Mega-menu promo card",
    usedFor: "Feature card on the right of the desktop mega menu",
    ratio: [3, 2],
    ratioLabel: "3:2 landscape",
    recommended: { width: 1200, height: 800 },
    minimum: { width: 828, height: 552 },
    fit: "cover",
    maxWidth: 1080,
    quality: 80,
    alpha: false,
    folder: "promotions",
    tips: ["Keep the bottom-left corner calm — the card title sits there", ...PHOTO_TIPS],
    multiple: false,
  },
  editorial: {
    id: "editorial",
    label: "Editorial image",
    usedFor: "“The Ritual Edit” block and editorial sections on the home page",
    ratio: [4, 5],
    ratioLabel: "4:5 portrait",
    recommended: { width: 1600, height: 2000 },
    minimum: { width: 1080, height: 1350 },
    fit: "cover",
    maxWidth: 1440,
    quality: 80,
    alpha: false,
    folder: "editorial",
    tips: PHOTO_TIPS,
    multiple: false,
  },
  "post-cover": {
    id: "post-cover",
    label: "Journal post cover",
    usedFor: "Journal / Ritual Edit article cover and article cards",
    ratio: [3, 2],
    ratioLabel: "3:2 landscape",
    recommended: { width: 2100, height: 1400 },
    minimum: { width: 1440, height: 960 },
    fit: "cover",
    maxWidth: 1920,
    quality: 80,
    alpha: false,
    folder: "journal",
    tips: PHOTO_TIPS,
    multiple: false,
  },
  "review-photo": {
    id: "review-photo",
    label: "Review photo",
    usedFor: "Customer photos on product reviews (shown after moderation)",
    ratio: null,
    ratioLabel: "Any shape — not cropped",
    recommended: { width: 1600, height: 1600 },
    minimum: { width: 640, height: 640 },
    fit: "contain",
    maxWidth: 1440,
    quality: 80,
    alpha: false,
    folder: "reviews",
    tips: ["Location data and other photo metadata are removed automatically", ...PHOTO_TIPS],
    multiple: true,
  },
  "og-image": {
    id: "og-image",
    label: "Social share image",
    usedFor: "Preview when a page is shared on WhatsApp, Facebook, X …",
    ratio: [1200, 630],
    ratioLabel: "1.91:1 (1200 × 630)",
    recommended: { width: 1200, height: 630 },
    minimum: { width: 1200, height: 630 },
    fit: "cover",
    maxWidth: 1440,
    quality: 85,
    alpha: false,
    folder: "seo",
    tips: ["Keep text and logos inside the centre — some apps crop to a square", ...PHOTO_TIPS],
    multiple: false,
  },
  "video-poster": {
    id: "video-poster",
    label: "Hero video poster",
    usedFor: "Still frame shown before the hero video plays (and when video is off)",
    ratio: [16, 9],
    ratioLabel: "16:9 landscape",
    recommended: { width: 1920, height: 1080 },
    minimum: { width: 1440, height: 810 },
    fit: "cover",
    maxWidth: 1920,
    quality: 80,
    alpha: false,
    folder: "hero",
    tips: ["Use the first frame of the video so the switch is seamless", ...PHOTO_TIPS],
    multiple: false,
  },
};

export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024; // hard limit
export const WARN_UPLOAD_BYTES = 10 * 1024 * 1024; // brief: warn over 10 MB
export const WARN_MIN_WIDTH = 1080; // brief: warn under 1080px wide (photo slots)
export const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"] as const;

export function isSlotId(v: unknown): v is SlotId {
  return typeof v === "string" && v in UPLOAD_SLOTS;
}

/** Widths actually generated for an image whose processed width is `outWidth`. */
export function widthsFor(outWidth: number, slotMaxWidth: number): number[] {
  const max = Math.min(outWidth, slotMaxWidth);
  const list: number[] = MEDIA_WIDTHS.filter((w) => w < max);
  list.push(max);
  return list;
}

export type UploadCheck = { level: "error" | "warning"; message: string };

/**
 * Pre-upload checks against a slot (run in the browser for instant feedback
 * and again on the server, which is authoritative).
 */
export function checkUpload(
  slot: UploadSlot,
  file: { bytes: number; type: string; width: number; height: number },
): UploadCheck[] {
  const out: UploadCheck[] = [];
  if (!(ACCEPTED_TYPES as readonly string[]).includes(file.type)) {
    out.push({ level: "error", message: "Use a JPG, PNG or WebP image." });
  }
  if (file.bytes > MAX_UPLOAD_BYTES) {
    out.push({ level: "error", message: `This file is ${mb(file.bytes)} — the limit is ${mb(MAX_UPLOAD_BYTES)}.` });
  } else if (file.bytes > WARN_UPLOAD_BYTES) {
    out.push({
      level: "warning",
      message: `Large file (${mb(file.bytes)}). It will be compressed, but uploads are faster under 10 MB.`,
    });
  }
  if (file.width && file.height) {
    if (file.width < slot.minimum.width || file.height < slot.minimum.height) {
      out.push({
        level: "warning",
        message: `Small image (${file.width} × ${file.height}px). It may look soft — at least ${slot.minimum.width} × ${slot.minimum.height}px is recommended.`,
      });
    } else if (slot.fit === "cover" && file.width < WARN_MIN_WIDTH && slot.minimum.width >= WARN_MIN_WIDTH) {
      out.push({
        level: "warning",
        message: `Image is under ${WARN_MIN_WIDTH}px wide and may look soft on large screens.`,
      });
    }
    if (slot.ratio && slot.fit === "cover") {
      const want = slot.ratio[0] / slot.ratio[1];
      const have = file.width / file.height;
      if (Math.abs(have - want) / want > 0.02) {
        out.push({
          level: "warning",
          message: `This image is ${describeRatio(file.width, file.height)}; it will be centre-cropped to ${slot.ratioLabel}. Check the preview.`,
        });
      }
    }
  }
  return out;
}

function mb(bytes: number) {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function describeRatio(w: number, h: number) {
  const r = w / h;
  const known: [string, number][] = [
    ["1:1 square", 1],
    ["4:5 portrait", 0.8],
    ["3:4 portrait", 0.75],
    ["2:3 portrait", 2 / 3],
    ["9:16 portrait", 9 / 16],
    ["3:2 landscape", 1.5],
    ["4:3 landscape", 4 / 3],
    ["16:9 landscape", 16 / 9],
  ];
  const hit = known.find(([, v]) => Math.abs(v - r) / v < 0.02);
  return hit ? hit[0] : `${r.toFixed(2)}:1`;
}
