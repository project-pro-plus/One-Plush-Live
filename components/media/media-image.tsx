"use client";

import Image from "next/image";
import { mediaLoader, mediaSrc, type MediaAsset } from "@/lib/media/url";

type Props = {
  asset: MediaAsset;
  /** Must describe the real layout width (Image Rules 12A.3). Required for `fill` / responsive images. */
  sizes: string;
  /** Fill a positioned parent (with its own aspect ratio) instead of using intrinsic width/height. */
  fill?: boolean;
  /** Only for the ONE above-the-fold LCP image of a page (Next 16 replacement for `priority`). */
  lcp?: boolean;
  alt?: string;
  className?: string;
};

/**
 * Renders an R2 image through the custom loader: the browser picks a width from
 * `sizes`, and the loader points it at the matching pre-made WebP variant on
 * media.oneplush.lk. No Vercel image transformations are used.
 */
export function MediaImage({ asset, sizes, fill = false, lcp = false, alt, className }: Props) {
  const text = alt ?? asset.alt;
  const common = {
    loader: mediaLoader,
    src: mediaSrc(asset),
    sizes,
    className,
    placeholder: asset.blurDataURL ? ("blur" as const) : ("empty" as const),
    blurDataURL: asset.blurDataURL || undefined,
    preload: lcp,
    loading: lcp ? ("eager" as const) : ("lazy" as const),
    fetchPriority: lcp ? ("high" as const) : ("auto" as const),
  };
  return fill ? (
    <Image {...common} alt={text} fill />
  ) : (
    <Image {...common} alt={text} width={asset.width} height={asset.height} />
  );
}
