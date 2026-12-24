import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/** 32 random bytes, URL-safe. Used for session, verification and reset tokens. */
export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

/** Tokens are stored only as SHA-256 hashes — a database leak reveals no usable token. */
export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/**
 * A secret link token worked out from another value, so a retried request gives the
 * SAME link again. Useless to anyone without the server key; only its hash is stored.
 */
export function deriveToken(purpose: string, value: string): string {
  return createHmac("sha256", key()).update(`${purpose}:${value}`).digest("base64url");
}

/** A separate key for one purpose, derived from ENCRYPTION_KEY (keys never shared between uses). */
export function subKey(purpose: string): Buffer {
  return createHmac("sha256", key()).update(`subkey:${purpose}`).digest();
}

function key(): Buffer {
  const raw = process.env.ENCRYPTION_KEY;
  if (raw) {
    const buf = Buffer.from(raw, "base64");
    if (buf.length !== 32)
      throw new Error("ENCRYPTION_KEY must be 32 bytes, base64-encoded (openssl rand -base64 32).");
    return buf;
  }
  if (process.env.NODE_ENV === "production") throw new Error("ENCRYPTION_KEY is required in production.");
  return createHash("sha256").update("oneplush-dev-only-encryption-key").digest();
}
