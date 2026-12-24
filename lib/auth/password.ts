import "server-only";
import { createHash } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";

/** Argon2id, OWASP 2024 minimum (19 MiB, 2 passes, 1 lane). @node-rs/argon2 defaults to Argon2id. */
const ARGON = { memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

export function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON);
}

export async function verifyPassword(stored: string | null | undefined, password: string): Promise<boolean> {
  if (!stored) {
    // Spend the same time as a real check so response timing doesn't reveal unknown emails.
    await hash(password, ARGON);
    return false;
  }
  try {
    return await verify(stored, password);
  } catch {
    return false;
  }
}

/**
 * HaveIBeenPwned k-anonymity check: only the first 5 hex chars of the SHA-1
 * leave the server. Fails OPEN (returns false) if the service is slow or down,
 * so an outage never blocks sign-up — the strength policy still applies.
 */
export async function isBreachedPassword(password: string): Promise<boolean> {
  if (process.env.HIBP_DISABLED === "true") return false;
  const sha1 = createHash("sha1").update(password).digest("hex").toUpperCase();
  const prefix = sha1.slice(0, 5);
  const suffix = sha1.slice(5);
  try {
    const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { "Add-Padding": "true", "User-Agent": "oneplush-store" },
      signal: AbortSignal.timeout(2500),
      cache: "no-store",
    });
    if (!res.ok) return false;
    const body = await res.text();
    return body.split("\n").some((line) => {
      const [hashSuffix, count] = line.trim().split(":");
      return hashSuffix === suffix && Number(count) > 0;
    });
  } catch {
    return false;
  }
}
