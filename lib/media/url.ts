/**
 * Client-safe helpers for media URLs and the custom next/image loader
 * (Image Rules 12A.6 — Option A: pre-made WebP variants, zero Vercel image usage).
 *
 * Variant URL scheme (stable, never changes for a given image):
 *   {MEDIA_BASE}/{key}/w{width}.webp      e.g. https://media.oneplush.lk/products/3f9c…/w828.webp
 */
import type { ImageLoaderProps } from "next/image";
import { MEDIA_WIDTHS, type SlotId } from "@/lib/media/slots";
import { MEDIA_PUBLIC_URL } from "@/lib/config/app";

/** What the database stores for an uploaded image (embedded on products, banners …). */
export type MediaAsset = {
  /** Media document id (absent if the DB was not configured during a dev upload). */
  id?: string;
  key: string;
  slot: SlotId;
  /** Size of the largest variant. */
  width: number;
  height: number;
  /** Variant widths available, ascending. The last one is the largest. */
  widths: number[];
  /** ~16px WebP as a data URL — `placeholder="blur"`. */
  blurDataURL: string;
  alt: string;
};

/**
 * Public base URL for media.
 * - Production: the R2 custom domain (MEDIA_PUBLIC_URL in lib/config/app.ts), cached 1 year by Cloudflare.
 * - Development without R2 keys: served by /dev-media.
 * next.config.ts works this out and passes it in as NEXT_PUBLIC_MEDIA_URL.
 */
export const MEDIA_BASE = (
  process.env.NEXT_PUBLIC_MEDIA_URL || // set by next.config.ts from lib/config/app.ts
  (process.env.NODE_ENV === "production" ? MEDIA_PUBLIC_URL : "/dev-media")
).replace(/\/$/, "");

export function variantUrl(key: string, width: number) {
  return `${MEDIA_BASE}/${key}/w${width}.webp`;
}

/** The `src` given to next/image: the URL of the largest variant (a real, working URL). */
export function mediaSrc(asset: Pick<MediaAsset, "key" | "widths">) {
  return variantUrl(asset.key, asset.widths[asset.widths.length - 1]);
}

/**
 * next/image custom loader: maps the width the browser asks for to the
 * smallest pre-made variant that is at least that wide (never upscales).
 * Quality is baked in at upload time per slot, so `quality` is ignored.
 */
export function mediaLoader({ src, width }: ImageLoaderProps): string {
  const m = /^(.*)\/w(\d+)\.webp$/.exec(src);
  if (!m) return src;
  const [, base, maxStr] = m;
  const max = Number(maxStr);
  const available = [...MEDIA_WIDTHS.filter((w) => w < max), max];
  const pick = available.find((w) => w >= width) ?? max;
  return `${base}/w${pick}.webp`;
}

/** A saved video: the key of an uploaded one, or (older entries) a full link. */
export const videoSrc = (value: string) => (value.startsWith("https://") ? value : `${MEDIA_BASE}/${value}`);
