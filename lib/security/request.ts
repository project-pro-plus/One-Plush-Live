import "server-only";
import { headers } from "next/headers";

export type RequestInfo = { ip: string; userAgent: string; device: string };

/** Client IP: Vercel/Cloudflare set these; the left-most X-Forwarded-For entry is the client. */
export function clientIp(h: Headers): string {
  return (
    h.get("cf-connecting-ip") ??
    h.get("x-real-ip") ??
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  ).slice(0, 64);
}

/** A short human label for the sessions list — "Chrome on Windows". */
export function deviceLabel(ua: string): string {
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /SamsungBrowser/.test(ua)
        ? "Samsung Internet"
        : /Chrome\//.test(ua)
          ? "Chrome"
          : /Firefox\//.test(ua)
            ? "Firefox"
            : /Safari\//.test(ua)
              ? "Safari"
              : "Browser";
  const os = /iPhone|iPad/.test(ua)
    ? "iOS"
    : /Android/.test(ua)
      ? "Android"
      : /Windows/.test(ua)
        ? "Windows"
        : /Mac OS X/.test(ua)
          ? "macOS"
          : /Linux/.test(ua)
            ? "Linux"
            : "unknown device";
  return `${browser} on ${os}`;
}

export async function requestInfo(): Promise<RequestInfo> {
  const h = await headers();
  const userAgent = (h.get("user-agent") ?? "").slice(0, 400);
  return { ip: clientIp(h), userAgent, device: deviceLabel(userAgent) };
}
