import { BadgeCheck, Star } from "lucide-react";
import { cn } from "cn";
import { SectionHeading } from "@/components/home/section-heading";
import { MediaImage } from "@/components/media/media-image";
import { ReviewForm } from "@/components/product/review-form";
import { getReviews } from "@/lib/catalog/queries";

export function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("inline-flex gap-0.5", className)} role="img" aria-label={`${value.toFixed(1)} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          aria-hidden="true"
          className={cn("size-3.5 stroke-champagne", n <= Math.round(value) && "fill-champagne")}
        />
      ))}
    </span>
  );
}

const dateFmt = new Intl.DateTimeFormat("en-LK", { dateStyle: "medium", timeZone: "Asia/Colombo" });

/** Approved reviews, then the form to write one. */
export async function Reviews({
  productId,
  slug,
  rating,
  count,
}: {
  productId: string;
  slug: string;
  rating: number;
  count: number;
}) {
  const reviews = await getReviews(productId);
  return (
    <section id="reviews" aria-labelledby="reviews-title" className="scroll-mt-28 border-t border-line">
      <div className="container-lux py-16 sm:py-24">
        <SectionHeading id="reviews-title" eyebrow="Reviews" title="What clients say" />
        {reviews.length === 0 ? (
          <p className="text-taupe-strong">No reviews yet for this product.</p>
        ) : (
          <>
            {count > 0 && (
              <p className="mb-10 flex items-center gap-3 text-sm">
                <span className="font-serif text-4xl font-light">{rating.toFixed(1)}</span>
                <Stars value={rating} />
                <span className="text-taupe-strong">
                  {count} {count === 1 ? "review" : "reviews"}
                </span>
              </p>
            )}
            <ul className="grid gap-x-12 gap-y-10 md:grid-cols-2">
              {reviews.map((r) => (
                <li key={r.id} className="border-t border-line pt-6">
                  <Stars value={r.rating} />
                  {r.title && <h3 className="mt-3 font-serif text-xl font-light">{r.title}</h3>}
                  <p className="mt-2 text-[0.9375rem] leading-relaxed whitespace-pre-line">{r.body}</p>
                  {r.photos.length > 0 && (
                    <ul className="mt-4 flex gap-2">
                      {r.photos.map((ph) => (
                        <li key={ph.key} className="relative size-20 overflow-hidden bg-sand">
                          <MediaImage
                            asset={ph}
                            sizes="80px"
                            fill
                            alt={`Photo from ${r.authorName}`}
                            className="object-cover"
                          />
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-taupe-strong">
                    <span className="text-ink">{r.authorName}</span>
                    <time dateTime={r.createdAt}>{dateFmt.format(new Date(r.createdAt))}</time>
                    {r.verifiedPurchase && (
                      <span className="inline-flex items-center gap-1 text-success">
                        <BadgeCheck className="size-3.5" aria-hidden="true" /> Verified purchase
                      </span>
                    )}
                  </p>
                  {r.reply && (
                    <div className="mt-4 border-l border-champagne pl-4 text-sm text-taupe-strong">
                      <p className="text-ink">Reply from ONE PLUSH</p>
                      <p className="mt-1 whitespace-pre-line">{r.reply}</p>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="mt-12">
          <ReviewForm productId={productId} slug={slug} />
        </div>
      </div>
    </section>
  );
}
