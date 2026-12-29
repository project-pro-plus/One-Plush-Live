"use client";

import { useId, useState } from "react";
import { Loader2, Trash2, Video } from "lucide-react";
import { Btn } from "@/components/admin/form";
import { postJson, putWithProgress } from "@/lib/media/client-upload";
import { videoSrc } from "@/lib/media/url";
import { MAX_VIDEO_BYTES, VIDEO_TOO_LARGE, VIDEO_TYPES } from "@/lib/media/video";

/** One video, MP4 or WebM, up to 3 MB. `value` is its key in the media bucket (older banners: a full link). */
export function VideoField({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (key: string) => void;
  error?: string;
}) {
  const id = useId();
  const [progress, setProgress] = useState<number | null>(null);
  const [problem, setProblem] = useState("");

  async function upload(file: File) {
    setProblem("");
    if (!(VIDEO_TYPES as readonly string[]).includes(file.type)) return setProblem("Use an MP4 or WebM video.");
    if (file.size > MAX_VIDEO_BYTES) return setProblem(VIDEO_TOO_LARGE);
    setProgress(0);
    try {
      const pre = await postJson<{ uploadUrl: string; headers: Record<string, string>; token: string }>(
        "/api/upload/video",
        { contentType: file.type, size: file.size },
      );
      await putWithProgress(pre.uploadUrl, file, pre.headers, setProgress);
      onChange((await postJson<{ key: string }>("/api/upload/video", { token: pre.token })).key);
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setProgress(null);
    }
  }

  return (
    <div className="mt-6">
      <p className="mb-1.5 text-[0.66rem] font-medium tracking-[0.12em] uppercase">Video (optional)</p>
      {value ? (
        <div className="flex flex-wrap items-end gap-3">
          <video src={videoSrc(value)} controls muted playsInline className="max-h-72 max-w-full bg-sand" />
          <Btn variant="outline" onClick={() => onChange("")}>
            <Trash2 className="size-3.5" /> Remove video
          </Btn>
        </div>
      ) : (
        <label
          htmlFor={id}
          className="flex cursor-pointer flex-col items-center gap-2 border border-dashed border-stone bg-ivory px-4 py-6 text-center text-sm transition-colors focus-within:border-ink hover:border-ink"
        >
          {progress == null ? (
            <Video className="size-6 stroke-[1.3] text-taupe-strong" aria-hidden="true" />
          ) : (
            <Loader2 className="size-6 animate-spin text-taupe-strong" aria-hidden="true" />
          )}
          <span aria-live="polite">
            {progress == null
              ? "Choose a video"
              : progress < 1
                ? `Uploading ${Math.round(progress * 100)}%`
                : "Checking the video…"}
          </span>
          <span className="text-xs text-taupe-strong">MP4 or WebM · up to 3 MB</span>
          <input
            id={id}
            type="file"
            accept={VIDEO_TYPES.join(",")}
            disabled={progress != null}
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void upload(file);
            }}
          />
        </label>
      )}
      {(problem || error) && (
        <p role="alert" className="mt-1.5 text-xs text-danger">
          {problem || error}
        </p>
      )}
    </div>
  );
}
