import type { Types } from "mongoose";
import type { MediaAsset } from "@/lib/media/url";

/** An image as embedded on a product, brand, order … (models/_shared.ts → imageRefSchema). */
export type ImageRef = {
  media?: Types.ObjectId | null;
  key: string;
  slot: string;
  width: number;
  height: number;
  widths: number[];
  blurDataURL?: string | null;
  alt?: string | null;
};

/** Embedded image → plain object that can be passed to client components. */
export function toAsset(ref: ImageRef | null | undefined): MediaAsset | null {
  if (!ref?.key) return null;
  return {
    id: ref.media ? String(ref.media) : undefined,
    key: ref.key,
    slot: ref.slot as MediaAsset["slot"],
    width: ref.width,
    height: ref.height,
    widths: [...ref.widths],
    blurDataURL: ref.blurDataURL ?? "",
    alt: ref.alt ?? "",
  };
}
