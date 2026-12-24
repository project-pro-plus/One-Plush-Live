import "server-only";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { connectDb, isDbConfigured } from "@/lib/db/connect";
import { RateLimitHit } from "@/models/System";

/**
 * Fixed-window rate limits for auth and other abuse-prone endpoints.
 *
 * Storage, in order of preference:
 * 1. Upstash Redis (UPSTASH_REDIS_REST_URL/TOKEN) — fastest, shared across instances.
 * 2. MongoDB TTL collection — shared, used when Upstash isn't configured.
 * 3. In-memory — development without a database only.
 */
export const LIMITS = {
  login: { limit: 10, windowSec: 15 * 60 }, // per IP
  loginEmail: { limit: 20, windowSec: 60 * 60 }, // per account (the 5-strike lockout is separate)
  register: { limit: 5, windowSec: 60 * 60 },
  resendVerification: { limit: 3, windowSec: 60 * 60 },
  forgotPassword: { limit: 5, windowSec: 60 * 60 },
  resetPassword: { limit: 10, windowSec: 60 * 60 },
  twoFactor: { limit: 10, windowSec: 15 * 60 }, // guesses, per account
  twoFactorSend: { limit: 8, windowSec: 15 * 60 }, // emailed codes, per account
  changePassword: { limit: 10, windowSec: 60 * 60 },
  newsletter: { limit: 5, windowSec: 60 * 60 },
  cart: { limit: 120, windowSec: 60 }, // bag changes, per IP
  coupon: { limit: 15, windowSec: 10 * 60 }, // stops guessing codes
  checkout: { limit: 10, windowSec: 10 * 60 },
  payhereNotify: { limit: 20, windowSec: 60 * 60 }, // forged notifications kept as evidence, per IP
  search: { limit: 90, windowSec: 60 }, // instant suggestions, per IP
  contact: { limit: 5, windowSec: 60 * 60 },
  review: { limit: 10, windowSec: 60 * 60 },
  alert: { limit: 20, windowSec: 60 * 60 }, // back-in-stock / price-drop sign-ups
  track: { limit: 20, windowSec: 15 * 60 }, // guest order look-ups
  emailChange: { limit: 5, windowSec: 60 * 60 }, // codes sent / guessed, per account
  account: { limit: 30, windowSec: 60 * 60 }, // profile changes, deletion requests
} as const;
export type LimitName = keyof typeof LIMITS;

export type RateResult = { ok: boolean; remaining: number; retryAfterSec: number };

let upstash: Map<LimitName, Ratelimit> | null = null;
function upstashLimiter(name: LimitName): Ratelimit | null {
  const { UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: token } = process.env;
  if (!url || !token) return null;
  upstash ??= new Map();
  let rl = upstash.get(name);
  if (!rl) {
    const { limit, windowSec } = LIMITS[name];
    rl = new Ratelimit({
      redis: new Redis({ url, token }),
      limiter: Ratelimit.fixedWindow(limit, `${windowSec} s`),
      prefix: `op:rl:${name}`,
    });
    upstash.set(name, rl);
  }
  return rl;
}

const memory = new Map<string, { count: number; resetAt: number }>();

/** Counts one attempt for `key` and says whether it is allowed. Keys are hashed by callers when they contain PII. */
export async function rateLimit(name: LimitName, key: string): Promise<RateResult> {
  const { limit, windowSec } = LIMITS[name];
  const now = Date.now();

  const rl = upstashLimiter(name);
  if (rl) {
    const r = await rl.limit(key);
    return { ok: r.success, remaining: r.remaining, retryAfterSec: Math.max(0, Math.ceil((r.reset - now) / 1000)) };
  }

  const windowStart = Math.floor(now / (windowSec * 1000)) * windowSec * 1000;
  const resetAt = windowStart + windowSec * 1000;

  if (isDbConfigured()) {
    await connectDb();
    const doc = await RateLimitHit.findOneAndUpdate(
      { _id: `${name}:${key}:${windowStart}` },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(resetAt) } },
      { upsert: true, returnDocument: "after" },
    ).lean();
    const count = doc?.count ?? 1;
    return {
      ok: count <= limit,
      remaining: Math.max(0, limit - count),
      retryAfterSec: Math.ceil((resetAt - now) / 1000),
    };
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error("Rate limiting needs Upstash Redis or MongoDB in production.");
  }
  const id = `${name}:${key}`;
  const entry = memory.get(id);
  if (!entry || entry.resetAt <= now) memory.set(id, { count: 1, resetAt });
  else entry.count++;
  const count = memory.get(id)!.count;
  return {
    ok: count <= limit,
    remaining: Math.max(0, limit - count),
    retryAfterSec: Math.ceil((resetAt - now) / 1000),
  };
}

/** Friendly "try again in …" text. */
export function retryText(sec: number): string {
  if (sec < 90) return "in a minute";
  const min = Math.ceil(sec / 60);
  return min < 60 ? `in ${min} minutes` : "in about an hour";
}
