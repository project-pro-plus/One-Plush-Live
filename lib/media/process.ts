import "server-only";
import { createHash } from "node:crypto";
import sharp, { type Metadata } from "sharp";
import { widthsFor, type UploadSlot } from "@/lib/media/slots";

/** Formats we accept, detected from the file's bytes (magic numbers) by Sharp — never from the filename. */
const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp", "heif"]); // AVIF reports as "heif"
const MAX_INPUT_PIXELS = 100_000_000; // 10,000 × 10,000 — guards against decompression bombs
const CREAM = { r: 250, g: 247, b: 242 }; // transparent photos are flattened onto the page colour

export class ImageRejectedError extends Error {}

export type ProcessedImage = {
  width: number;
  height: number;
  variants: { width: number; height: number; body: Buffer }[];
  blurDataURL: string;
  sourceFormat: string;
  sourceWidth: number;
  sourceHeight: number;
  /** sha256 of slot + original bytes — content-addressed key, so the same upload is never stored twice. */
  hash: string;
};

/**
 * Validates and converts one uploaded image for a slot:
 * auto-rotate (EXIF) → strip metadata (incl. GPS) → crop to the slot ratio or
 * fit inside it → sRGB → WebP at every width in widthsFor() + blur placeholder.
 */
export async function processImage(input: Buffer, slot: UploadSlot): Promise<ProcessedImage> {
  const opts = { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error" as const };

  let meta: Metadata;
  try {
    meta = await sharp(input, opts).metadata();
  } catch {
    throw new ImageRejectedError("This file isn’t a readable image.");
  }
  if (!meta.format || !ALLOWED_FORMATS.has(meta.format)) {
    throw new ImageRejectedError("Use a JPG, PNG or WebP image.");
  }
  if (meta.format === "heif" && meta.compression !== "av1") {
    // HEIC from iPhones: no licence-free decoder on most servers.
    throw new ImageRejectedError("HEIC photos aren’t supported — export as JPG first.");
  }
  if ((meta.pages ?? 1) > 1) throw new ImageRejectedError("Animated images aren’t supported.");
  if (!meta.width || !meta.height) throw new ImageRejectedError("Could not read the image size.");

  // EXIF orientations 5–8 swap width and height once rotated.
  const rotated = (meta.orientation ?? 1) >= 5;
  const srcW = rotated ? meta.height : meta.width;
  const srcH = rotated ? meta.width : meta.height;

  // Target size of the master (largest) image.
  let outW: number;
  let outH: number;
  if (slot.fit === "cover" && slot.ratio) {
    const r = slot.ratio[0] / slot.ratio[1];
    const cropW = Math.min(srcW, Math.floor(srcH * r));
    outW = Math.min(cropW, slot.maxWidth);
    outH = Math.round(outW / r);
  } else {
    const scale = Math.min(1, slot.maxWidth / srcW, slot.maxWidth / srcH);
    outW = Math.max(1, Math.round(srcW * scale));
    outH = Math.max(1, Math.round(srcH * scale));
  }

  let base = sharp(input, opts).rotate();
  if (!slot.alpha) base = base.flatten({ background: CREAM });
  const master = await base
    .resize({ width: outW, height: outH, fit: slot.fit === "cover" ? "cover" : "fill", position: "centre" })
    .toColorspace("srgb")
    .png({ compressionLevel: 1 }) // lossless intermediate, encoded once to WebP per width below
    .toBuffer();

  const widths = widthsFor(outW, slot.maxWidth);
  const variants = await Promise.all(
    widths.map(async (w) => {
      const h = Math.round((w / outW) * outH);
      const body = await sharp(master)
        .resize({ width: w, height: h, fit: "fill" })
        .webp({ quality: slot.quality, alphaQuality: 100, effort: 5, smartSubsample: true })
        .toBuffer();
      return { width: w, height: h, body };
    }),
  );

  const blur = await sharp(master).resize({ width: 16 }).webp({ quality: 40 }).toBuffer();

  return {
    width: outW,
    height: outH,
    variants,
    blurDataURL: `data:image/webp;base64,${blur.toString("base64")}`,
    sourceFormat: meta.format === "heif" ? "avif" : meta.format,
    sourceWidth: srcW,
    sourceHeight: srcH,
    hash: createHash("sha256").update(slot.id).update(input).digest("hex").slice(0, 24),
  };
}
