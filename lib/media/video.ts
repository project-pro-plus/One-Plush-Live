/** Product videos (client-safe). Stored as uploaded: they are not converted. */
export const VIDEO_TYPES = ["video/mp4", "video/webm"] as const;
export const MAX_VIDEO_BYTES = 3 * 1024 * 1024;
export const VIDEO_TOO_LARGE = "The video is larger than 3 MB. Make it shorter or compress it, then try again.";
/** "videos/<hash>.mp4" */
export const VIDEO_KEY = /^videos\/[a-f0-9]{24}\.(mp4|webm)$/;

/** What the file really is, from its first bytes (the name and type sent by the browser can be wrong). */
export function videoKind(bytes: Uint8Array): "mp4" | "webm" | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return "webm";
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  // QuickTime, HEIC and AVIF files share MP4's container but don't play as MP4 everywhere.
  return ascii(4, 8) === "ftyp" && !/^(qt|hei|hev|mif|msf|avi)/.test(ascii(8, 12)) ? "mp4" : null;
}
