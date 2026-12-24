"use client";

import { getImageProps } from "next/image";
import { mediaLoader, mediaSrc, type MediaAsset } from "@/lib/media/url";

/**
 * One picture with a different crop for phones (Image Rules 12A: art direction).
 * Desktop 16:9 from 768px up, phone 4:5 below. Only the matching one is downloaded.
 */
export function ArtDirected({
  desktop,
  mobile,
  eager = false,
  className,
}: {
  desktop: MediaAsset;
  mobile: MediaAsset | null;
  eager?: boolean;
  className?: string;
}) {
  const common = { alt: desktop.alt, sizes: "100vw", loader: mediaLoader };
  const d = getImageProps({ ...common, src: mediaSrc(desktop), width: desktop.width, height: desktop.height });
  const m = mobile
    ? getImageProps({ ...common, src: mediaSrc(mobile), width: mobile.width, height: mobile.height })
    : null;
  const { srcSet: desktopSet, ...img } = d.props;
  return (
    <picture>
      {m && <source media="(max-width: 767px)" srcSet={m.props.srcSet} sizes="100vw" />}
      <source media="(min-width: 768px)" srcSet={desktopSet} sizes="100vw" />
      {/* getImageProps output: art direction needs a plain <img> inside <picture>. */}
      <img
        {...img}
        srcSet={desktopSet}
        alt={desktop.alt}
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : "auto"}
        className={className}
        style={{
          backgroundImage: desktop.blurDataURL ? `url(${desktop.blurDataURL})` : undefined,
          backgroundSize: "cover",
        }}
      />
    </picture>
  );
}
