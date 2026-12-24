"use client";

import { ImageUploader } from "@/components/admin/image-uploader";
import type { SlotId } from "@/lib/media/slots";
import type { MediaAsset } from "@/lib/media/url";

/** One image (or a gallery) in a form, with the slot's ratio and size advice shown above it. */
export function ImageField({
  label,
  slot,
  value,
  onChange,
}: {
  label: string;
  slot: SlotId;
  value: MediaAsset | null;
  onChange: (v: MediaAsset | null) => void;
}) {
  return (
    <div>
      <p className="mb-1.5 text-[0.66rem] font-medium tracking-[0.12em] uppercase">{label}</p>
      <ImageUploader slot={slot} value={value ? [value] : []} onChange={(v) => onChange(v[0] ?? null)} maxFiles={1} />
    </div>
  );
}
