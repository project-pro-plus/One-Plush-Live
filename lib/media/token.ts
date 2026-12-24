import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { subKey } from "@/lib/auth/crypto";

/**
 * Small signed, expiring tokens (HMAC-SHA256) that tie an upload's "complete"
 * call to exactly what was presigned (key, slot, size, type, uploader).
 * Nothing about a pending upload has to be stored server-side.
 */
/** Its own key, worked out from ENCRYPTION_KEY (so .env needs one secret less). */
const secret = () => subKey("media-upload-token");

const b64 = (buf: Buffer) => buf.toString("base64url");

export function signToken(payload: Record<string, unknown>, expiresInSeconds: number): string {
  const body = b64(Buffer.from(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + expiresInSeconds })));
  const sig = b64(createHmac("sha256", secret()).update(body).digest());
  return `${body}.${sig}`;
}

export function verifyToken<T extends Record<string, unknown>>(token: string): (T & { exp: number }) | null {
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = createHmac("sha256", secret()).update(body).digest();
  const given = Buffer.from(sig, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as T & { exp: number };
    if (typeof data.exp !== "number" || data.exp < Math.floor(Date.now() / 1000)) return null;
    return data;
  } catch {
    return null;
  }
}
