"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { Maximize2, Play } from "lucide-react";
import { cn } from "cn";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { MediaImage } from "@/components/media/media-image";
import { ProductArt } from "@/components/store/product-art";
import { useVariant } from "@/components/product/variant-state";
import { mediaLoader, mediaSrc, type MediaAsset } from "@/lib/media/url";
import type { ProductArtSpec } from "@/lib/catalog/art";

/** Main image column: half the viewport on desktop, full width below lg (Image Rules 12A.3). */
const MAIN_SIZES = "(max-width: 1024px) 100vw, 50vw";

type Slide = { kind: "image"; asset: MediaAsset } | { kind: "video"; src: string; poster: MediaAsset | null };

type GalleryProps = { title: string; images: MediaAsset[]; videoUrl: string | null; art: ProductArtSpec };

/** Remounts when the selected shade has its own photo, so the gallery restarts on that photo. */
export function ProductGallery(props: GalleryProps) {
  const { variant } = useVariant();
  return <Gallery key={variant.image?.key ?? "product"} {...props} />;
}

function Gallery({ title, images, videoUrl, art }: GalleryProps) {
  const { variant } = useVariant();
  // The selected shade's own photo leads the gallery.
  const ordered = variant.image ? [variant.image, ...images.filter((i) => i.key !== variant.image!.key)] : images;
  const slides: Slide[] = [
    ...ordered.map((asset) => ({ kind: "image" as const, asset })),
    ...(videoUrl ? [{ kind: "video" as const, src: videoUrl, poster: images[0] ?? null }] : []),
  ];
  const [index, setIndex] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const track = useRef<HTMLDivElement>(null);

  function goTo(i: number) {
    setIndex(i);
    const el = track.current;
    if (el) el.scrollTo({ left: el.clientWidth * i, behavior: "smooth" });
  }

  if (!slides.length) {
    // No photography yet — the illustrated still-life, tinted to the selected shade.
    const tinted = variant.shade?.hex ? { ...art, tint: variant.shade.hex } : art;
    return (
      <div className="relative aspect-[4/5] overflow-hidden bg-sand">
        <ProductArt art={tinted} />
        <p className="sr-only">{title}</p>
      </div>
    );
  }

  return (
    <div className={cn(slides.length > 1 && "lg:grid lg:grid-cols-[5rem_minmax(0,1fr)] lg:gap-4")}>
      {/* Thumbnails (desktop: vertical rail) */}
      {slides.length > 1 && (
        <ul
          className="order-2 mt-3 flex gap-2 overflow-x-auto lg:order-none lg:mt-0 lg:flex-col"
          aria-label="Product images"
        >
          {slides.map((s, i) => (
            <li key={i}>
              <button
                type="button"
                onClick={() => goTo(i)}
                aria-current={i === index}
                aria-label={s.kind === "video" ? "Play video" : `Show image ${i + 1}`}
                className={cn(
                  "relative block size-16 overflow-hidden bg-sand ring-offset-2 ring-offset-cream transition lg:size-20",
                  i === index ? "ring-1 ring-ink" : "opacity-70 hover:opacity-100",
                )}
              >
                {s.kind === "image" ? (
                  <Image
                    loader={mediaLoader}
                    src={mediaSrc(s.asset)}
                    alt=""
                    width={80}
                    height={100}
                    className="size-full object-cover"
                  />
                ) : (
                  <span className="grid size-full place-items-center">
                    <Play className="size-5 stroke-[1.4]" />
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Main: swipeable on touch (scroll-snap), click to zoom */}
      <div className="relative">
        <div
          ref={track}
          onScroll={(e) => {
            const el = e.currentTarget;
            const i = Math.round(el.scrollLeft / el.clientWidth);
            if (i !== index) setIndex(i);
          }}
          className="flex snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto [&::-webkit-scrollbar]:hidden"
        >
          {slides.map((s, i) => (
            <div key={i} className="relative aspect-[4/5] w-full shrink-0 snap-center overflow-hidden bg-sand">
              {s.kind === "image" ? (
                <ZoomImage asset={s.asset} lcp={i === 0} alt={i === 0 ? title : `${title} — image ${i + 1}`} />
              ) : (
                <video
                  src={s.src}
                  controls
                  playsInline
                  preload="none"
                  poster={s.poster ? mediaLoader({ src: mediaSrc(s.poster), width: 1080 }) : undefined}
                  className="size-full object-cover"
                >
                  <track kind="captions" />
                </video>
              )}
            </div>
          ))}
        </div>
        {slides[index]?.kind === "image" && (
          <button
            type="button"
            onClick={() => setZoomOpen(true)}
            className="absolute right-3 bottom-3 grid size-11 place-items-center rounded-full bg-ivory/90 backdrop-blur-sm hover:bg-ivory"
            aria-label="Open full-screen image"
          >
            <Maximize2 className="size-4 stroke-[1.4]" />
          </button>
        )}
        {slides.length > 1 && (
          <div className="mt-3 flex justify-center gap-1.5 lg:hidden" aria-hidden="true">
            {slides.map((_, i) => (
              <span key={i} className={cn("h-0.5 w-5 transition-colors", i === index ? "bg-ink" : "bg-line")} />
            ))}
          </div>
        )}
      </div>

      <Dialog open={zoomOpen} onOpenChange={setZoomOpen}>
        <DialogContent className="h-[92svh] max-w-[min(92vw,70rem)] border-0 bg-ivory p-0 sm:max-w-[min(92vw,70rem)]">
          <DialogTitle className="sr-only">{title}</DialogTitle>
          {slides[index]?.kind === "image" && (
            <div className="relative size-full">
              <MediaImage
                asset={(slides[index] as { asset: MediaAsset }).asset}
                sizes="92vw"
                fill
                alt={title}
                className="object-contain"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Hover-to-magnify on pointer devices (the image scales around the cursor). */
function ZoomImage({ asset, lcp, alt }: { asset: MediaAsset; lcp: boolean; alt: string }) {
  const [origin, setOrigin] = useState<string | null>(null);
  return (
    <div
      className="absolute inset-0 [@media(hover:hover)]:cursor-zoom-in"
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse") return;
        const r = e.currentTarget.getBoundingClientRect();
        setOrigin(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`);
      }}
      onPointerLeave={() => setOrigin(null)}
    >
      <div
        className="absolute inset-0 transition-transform duration-300 ease-out"
        style={origin ? { transform: "scale(2)", transformOrigin: origin } : undefined}
      >
        <MediaImage asset={asset} sizes={MAIN_SIZES} fill lcp={lcp} alt={alt} className="object-cover" />
      </div>
    </div>
  );
}
