"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ImagePlus,
  Info,
  Loader2,
  Trash2,
  XCircle,
} from "lucide-react";
import { cn } from "cn";
import { MediaImage } from "@/components/media/media-image";
import { ACCEPTED_TYPES, checkUpload, UPLOAD_SLOTS, type SlotId, type UploadCheck } from "@/lib/media/slots";
import type { MediaAsset } from "@/lib/media/url";

type Pending = {
  id: string;
  name: string;
  previewUrl: string;
  checks: UploadCheck[];
  status: "checking" | "uploading" | "processing" | "error";
  progress: number;
  error?: string;
};

type Props = {
  slot: SlotId;
  value: MediaAsset[];
  onChange: (assets: MediaAsset[]) => void;
  /** Override the slot default (e.g. limit the product gallery to 8). */
  maxFiles?: number;
  className?: string;
};

/**
 * Admin image uploader. Every instance shows the slot's correct ratio,
 * recommended and minimum size, a crop preview, and warnings before upload.
 * Flow: presign → PUT to R2 (private incoming bucket) → complete (Sharp → WebP variants).
 */
export function ImageUploader({ slot: slotId, value, onChange, maxFiles, className }: Props) {
  const slot = UPLOAD_SLOTS[slotId];
  const limit = maxFiles ?? (slot.multiple ? 12 : 1);
  const inputId = useId();
  const [pending, setPending] = useState<Pending[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const valueRef = useRef(value);
  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  const ratioCss = slot.ratio ? `${slot.ratio[0]} / ${slot.ratio[1]}` : "5 / 2";
  const update = (id: string, patch: Partial<Pending>) =>
    setPending((list) => list.map((p) => (p.id === id ? { ...p, ...patch } : p)));

  const uploadOne = useCallback(
    async (file: File) => {
      const id = crypto.randomUUID();
      const previewUrl = URL.createObjectURL(file);
      setPending((list) => [...list, { id, name: file.name, previewUrl, checks: [], status: "checking", progress: 0 }]);

      // 1. Instant checks in the browser (the server re-checks everything).
      let width = 0;
      let height = 0;
      try {
        const bmp = await createImageBitmap(file);
        width = bmp.width;
        height = bmp.height;
        bmp.close();
      } catch {
        /* unreadable — the type check / server will report it */
      }
      const checks = checkUpload(slot, { bytes: file.size, type: file.type, width, height });
      update(id, { checks });
      if (checks.some((c) => c.level === "error")) {
        update(id, { status: "error", error: checks.find((c) => c.level === "error")!.message });
        return;
      }

      try {
        // 2. Presign
        update(id, { status: "uploading" });
        const pre = await postJson<{ uploadUrl: string; headers: Record<string, string>; token: string }>(
          "/api/upload/presign",
          { slot: slot.id, contentType: file.type, size: file.size, filename: file.name },
        );

        // 3. PUT the raw file straight to storage, with progress.
        await putWithProgress(pre.uploadUrl, file, pre.headers, (p) => update(id, { progress: p }));

        // 4. Convert to WebP variants on the server.
        update(id, { status: "processing", progress: 1 });
        const asset = await postJson<MediaAsset>("/api/upload/complete", { token: pre.token, alt: "" });

        const next = slot.multiple ? [...valueRef.current.filter((a) => a.key !== asset.key), asset] : [asset];
        valueRef.current = next;
        onChange(next);
        setPending((list) => list.filter((p) => p.id !== id));
        URL.revokeObjectURL(previewUrl);
      } catch (e) {
        update(id, { status: "error", error: e instanceof Error ? e.message : "Upload failed" });
      }
    },
    [slot, onChange],
  );

  const handleFiles = async (files: FileList | File[]) => {
    const room = limit - valueRef.current.length;
    const list = Array.from(files).slice(0, Math.max(0, slot.multiple ? room : 1));
    for (const f of list) await uploadOne(f); // sequential: kinder to mobile connections
  };

  const move = (i: number, d: -1 | 1) => {
    const next = [...value];
    const j = i + d;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };

  const full = value.length >= limit;

  return (
    <div className={cn("space-y-4", className)}>
      {/* ── Ratio & size guide (shown at every upload point) ── */}
      <div className="flex gap-4 border border-line bg-ivory p-4">
        <div className="flex w-14 shrink-0 items-start justify-center pt-1" aria-hidden="true">
          <div
            className="w-12 border border-dashed border-champagne-deep/70 bg-sand/60"
            style={{ aspectRatio: ratioCss }}
          />
        </div>
        <div className="min-w-0 text-sm">
          <p className="font-medium text-ink">{slot.label}</p>
          <p className="mt-0.5 text-xs text-taupe-strong">{slot.usedFor}</p>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
            <dt className="text-taupe-strong">Ratio</dt>
            <dd className="font-medium text-ink">{slot.ratioLabel}</dd>
            <dt className="text-taupe-strong">Recommended</dt>
            <dd className="text-ink">
              {slot.recommended.width} × {slot.recommended.height} px
            </dd>
            <dt className="text-taupe-strong">Minimum</dt>
            <dd className="text-ink">
              {slot.minimum.width} × {slot.minimum.height} px
            </dd>
            <dt className="text-taupe-strong">Result</dt>
            <dd className="text-ink">
              {slot.fit === "cover" ? "Centre-cropped to the ratio" : "Not cropped, only resized"} · WebP
            </dd>
          </dl>
          {slot.tips.length > 0 && (
            <ul className="mt-3 space-y-1 text-xs text-taupe-strong">
              {slot.tips.map((t) => (
                <li key={t} className="flex gap-1.5">
                  <Info className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                  {t}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* ── Uploaded images ── */}
      {value.length > 0 && (
        <ul
          className={cn(
            "grid gap-3",
            slot.multiple ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4" : "max-w-sm grid-cols-1",
          )}
        >
          {value.map((a, i) => (
            <li key={a.key} className="border border-line bg-ivory">
              <div
                className="relative overflow-hidden bg-sand"
                style={{ aspectRatio: slot.ratio ? ratioCss : `${a.width} / ${a.height}` }}
              >
                <MediaImage
                  asset={a}
                  fill
                  sizes="(max-width: 640px) 50vw, 256px"
                  className={slot.fit === "contain" ? "object-contain p-3" : "object-cover"}
                />
                {slot.multiple && i === 0 && (
                  <span className="absolute top-2 left-2 bg-ink px-2 py-0.5 text-[0.6rem] tracking-[0.12em] text-cream uppercase">
                    Main
                  </span>
                )}
              </div>
              <div className="space-y-2 p-2">
                <label className="block">
                  <span className="sr-only">Alt text for image {i + 1}</span>
                  <input
                    value={a.alt}
                    maxLength={200}
                    onChange={(e) => onChange(value.map((v) => (v.key === a.key ? { ...v, alt: e.target.value } : v)))}
                    placeholder="Describe the image (alt text)"
                    className={cn(
                      "h-9 w-full border bg-white px-2 text-xs outline-none focus:border-ink",
                      a.alt.trim() ? "border-line" : "border-preorder/60",
                    )}
                  />
                </label>
                <div className="flex items-center justify-between text-xs text-taupe-strong">
                  <span>
                    {a.width} × {a.height}
                  </span>
                  <span className="flex">
                    {slot.multiple && (
                      <>
                        <IconBtn label="Move left" onClick={() => move(i, -1)} disabled={i === 0}>
                          <ArrowLeft className="size-3.5" />
                        </IconBtn>
                        <IconBtn label="Move right" onClick={() => move(i, 1)} disabled={i === value.length - 1}>
                          <ArrowRight className="size-3.5" />
                        </IconBtn>
                      </>
                    )}
                    <IconBtn label="Remove image" onClick={() => onChange(value.filter((v) => v.key !== a.key))}>
                      <Trash2 className="size-3.5" />
                    </IconBtn>
                  </span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* ── In-progress uploads with crop preview ── */}
      {pending.length > 0 && (
        <ul className="space-y-3">
          {pending.map((p) => (
            <li key={p.id} className="flex gap-3 border border-line bg-ivory p-3">
              <div className="relative w-20 shrink-0 overflow-hidden bg-sand" style={{ aspectRatio: ratioCss }}>
                {/* Crop preview: exactly what centre-cropping to the slot ratio will keep */}
                {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview, never optimised */}
                <img
                  src={p.previewUrl}
                  alt=""
                  className={cn("h-full w-full", slot.fit === "cover" ? "object-cover" : "object-contain")}
                />
              </div>
              <div className="min-w-0 flex-1 text-xs">
                <p className="truncate font-medium text-ink">{p.name}</p>
                <p className="mt-1 flex items-center gap-1.5 text-taupe-strong" aria-live="polite">
                  {p.status === "error" ? (
                    <XCircle className="size-3.5 text-danger" aria-hidden="true" />
                  ) : (
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                  )}
                  {p.status === "checking" && "Checking…"}
                  {p.status === "uploading" && `Uploading ${Math.round(p.progress * 100)}%`}
                  {p.status === "processing" && "Converting to WebP…"}
                  {p.status === "error" && <span className="text-danger">{p.error}</span>}
                </p>
                {p.status === "uploading" && (
                  <div className="mt-2 h-0.5 bg-line">
                    <div className="h-full bg-ink transition-[width]" style={{ width: `${p.progress * 100}%` }} />
                  </div>
                )}
                {p.checks
                  .filter((c) => c.level === "warning")
                  .map((c) => (
                    <p key={c.message} className="mt-1.5 flex gap-1.5 text-preorder">
                      <AlertTriangle className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                      {c.message}
                    </p>
                  ))}
                {p.status === "error" && (
                  <button
                    type="button"
                    className="mt-2 text-[0.65rem] tracking-[0.12em] uppercase underline underline-offset-4"
                    onClick={() => {
                      URL.revokeObjectURL(p.previewUrl);
                      setPending((l) => l.filter((x) => x.id !== p.id));
                    }}
                  >
                    Dismiss
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* ── Drop zone ── */}
      {!full && (
        <label
          htmlFor={inputId}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            void handleFiles(e.dataTransfer.files);
          }}
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center gap-2 border border-dashed px-4 py-8 text-center transition-colors focus-within:border-ink",
            dragOver ? "border-ink bg-sand/60" : "border-stone bg-ivory hover:border-ink",
          )}
        >
          <ImagePlus className="size-6 stroke-[1.3] text-taupe-strong" aria-hidden="true" />
          <span className="text-sm text-ink">
            {slot.multiple
              ? "Drop images here or click to choose"
              : value.length
                ? "Replace image"
                : "Drop an image here or click to choose"}
          </span>
          <span className="text-xs text-taupe-strong">
            {slot.ratioLabel} · {slot.recommended.width} × {slot.recommended.height} px recommended
            {slot.multiple && ` · up to ${limit} images`}
          </span>
          <input
            id={inputId}
            type="file"
            accept={ACCEPTED_TYPES.join(",")}
            multiple={slot.multiple}
            className="sr-only"
            onChange={(e) => {
              if (e.target.files) void handleFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </label>
      )}
      {full && slot.multiple && (
        <p className="flex items-center gap-1.5 text-xs text-taupe-strong">
          <CheckCircle2 className="size-3.5 text-success" aria-hidden="true" /> Maximum of {limit} images reached.
        </p>
      )}
    </div>
  );
}

function IconBtn({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="grid size-8 place-items-center text-ink hover:bg-sand disabled:opacity-30"
    >
      {children}
    </button>
  );
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data as T;
}

function putWithProgress(url: string, file: File, headers: Record<string, string>, onProgress: (p: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Upload failed (${xhr.status})`));
    xhr.onerror = () => reject(new Error("Network error during upload"));
    xhr.send(file);
  });
}
