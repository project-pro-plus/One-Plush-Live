"use client";

import Link from "next/link";
import { useState } from "react";
import { ImageUploader } from "@/components/admin/image-uploader";
import { UPLOAD_SLOTS, type SlotId } from "@/lib/media/slots";
import type { MediaAsset } from "@/lib/media/url";

export function UploadPlayground() {
  const [values, setValues] = useState<Partial<Record<SlotId, MediaAsset[]>>>({});
  const slots = Object.values(UPLOAD_SLOTS);

  return (
    <main className="container-lux py-12">
      <p className="eyebrow text-taupe-strong">Development only</p>
      <h1 className="mt-3 text-4xl">Upload points &amp; image ratios</h1>
      <p className="mt-3 max-w-2xl text-sm text-taupe-strong">
        Every place staff can upload an image, with its required ratio and size. Files are converted to WebP variants
        and stored in R2 (or in <code>.media/</code> when there are no R2 keys). Uploads need an admin sign-in with
        two-step verification (
        <Link href="/admin/login" className="underline underline-offset-4">
          /admin/login
        </Link>
        ), exactly as in production.
      </p>
      <div className="mt-10 grid gap-10 lg:grid-cols-2">
        {slots.map((slot) => (
          <section key={slot.id} aria-labelledby={`slot-${slot.id}`}>
            <h2 id={`slot-${slot.id}`} className="mb-3 font-sans text-xs font-medium tracking-[0.16em] uppercase">
              {slot.id}
            </h2>
            <ImageUploader
              slot={slot.id}
              value={values[slot.id] ?? []}
              onChange={(v) => setValues((s) => ({ ...s, [slot.id]: v }))}
            />
          </section>
        ))}
      </div>
    </main>
  );
}
