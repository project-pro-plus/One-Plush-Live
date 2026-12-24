"use client";

import Link from "next/link";
import { useState } from "react";
import { Star } from "lucide-react";
import { cn } from "cn";
import { FormAlert, SubmitButton, TextField } from "@/components/auth/fields";
import { useAction } from "@/components/account/use-action";
import { Button } from "@/components/ui/button";
import { submitReviewAction } from "@/lib/actions/account";

/** Any signed-in client can review; buyers get a "Verified purchase" badge. Shown after a check by staff. */
export function ReviewForm({ productId, slug }: { productId: string; slug: string }) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const a = useAction(submitReviewAction);
  const r = a.result;
  if (r?.ok) return <FormAlert tone="success">{r.message}</FormAlert>;
  if (!open)
    return (
      <Button variant="outline" onClick={() => setOpen(true)}>
        Write a review
      </Button>
    );
  const signIn = r && !r.ok && /sign in/i.test(r.error);
  return (
    <form
      noValidate
      className="max-w-xl space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        a.run({ productId, rating, title, body });
      }}
    >
      {signIn ? (
        <FormAlert tone="info">
          Please{" "}
          <Link
            href={`/account/login?next=${encodeURIComponent(`/p/${slug}#reviews`)}`}
            className="underline underline-offset-4"
          >
            sign in
          </Link>{" "}
          to write a review.
        </FormAlert>
      ) : (
        a.message && <FormAlert tone="error">{a.message}</FormAlert>
      )}
      <fieldset>
        <legend className="mb-2 block text-[0.7rem] font-medium tracking-[0.14em] text-ink uppercase">
          Your rating
        </legend>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="cursor-pointer p-1">
              <input
                type="radio"
                name="rating"
                value={n}
                checked={rating === n}
                onChange={() => setRating(n)}
                className="peer sr-only"
              />
              <Star
                aria-hidden="true"
                className={cn(
                  "size-6 stroke-champagne peer-focus-visible:outline-2 peer-focus-visible:outline-ink",
                  n <= rating && "fill-champagne",
                )}
              />
              <span className="sr-only">
                {n} {n === 1 ? "star" : "stars"}
              </span>
            </label>
          ))}
        </div>
        {a.fieldError("rating") && <p className="mt-1.5 text-xs text-danger">{a.fieldError("rating")}</p>}
      </fieldset>
      <TextField label="Headline (optional)" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
      <div>
        <label
          htmlFor="review-body"
          className="mb-2 block text-[0.7rem] font-medium tracking-[0.14em] text-ink uppercase"
        >
          Your review
        </label>
        <textarea
          id="review-body"
          rows={5}
          maxLength={3000}
          value={body}
          aria-invalid={!!a.fieldError("body") || undefined}
          onChange={(e) => setBody(e.target.value)}
          className="w-full rounded-[2px] border border-line bg-white px-4 py-3 text-[0.95rem] outline-none focus:border-ink aria-[invalid=true]:border-danger"
          placeholder="How did it feel, smell, last? Would you buy it again?"
        />
        {a.fieldError("body") && <p className="mt-1.5 text-xs text-danger">{a.fieldError("body")}</p>}
      </div>
      <SubmitButton pending={a.pending} className="sm:w-auto">
        {a.pending ? "Sending…" : "Send review"}
      </SubmitButton>
    </form>
  );
}
