import { cn } from "cn";
import { MediaImage } from "@/components/media/media-image";
import type { MediaAsset } from "@/lib/media/url";

/**
 * A brand's logo, or its name in the house serif until one is uploaded.
 * Logos are sized by area, not height, so a square mark and a long thin
 * wordmark carry the same visual weight side by side.
 */
export function BrandLogo({ name, logo, className }: { name: string; logo: MediaAsset | null; className?: string }) {
  if (!logo) return <span className={cn("font-serif text-xl font-light sm:text-2xl", className)}>{name}</span>;
  const ratio = logo.width / logo.height;
  const width = Math.round(Math.min(200, Math.sqrt(3600 * ratio)));
  return (
    <span className={cn("block max-w-full", className)} style={{ width }}>
      <MediaImage asset={{ ...logo, blurDataURL: "" }} alt={name} sizes={`${width}px`} className="h-auto w-full" />
    </span>
  );
}
