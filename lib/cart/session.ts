import "server-only";
import { cookies } from "next/headers";
import { randomToken, sha256 } from "@/lib/auth/crypto";
import { readSession } from "@/lib/auth/session";
import { mergeGuestCart, type CartOwner } from "@/lib/cart/service";
import { isDbConfigured } from "@/lib/db/connect";

/**
 * Whose bag is this? The signed-in customer's, or a guest's. A guest holds a random
 * 256-bit id in an http-only cookie; the database stores only its hash, so nobody can
 * guess or look up another shopper's bag.
 */
const PROD = process.env.NODE_ENV === "production";
const COOKIE = PROD ? "__Host-op_bag" : "op_bag";
const MAX_AGE = 30 * 24 * 3600;

async function guestToken(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? token : null;
}

/** Null when a guest has never put anything in a bag. */
export async function currentCartOwner(): Promise<CartOwner | null> {
  if (!isDbConfigured()) return null;
  const s = await readSession("customer");
  if (s) return { userId: s.user.id };
  const token = await guestToken();
  return token ? { guestId: sha256(token) } : null;
}

/** For changes: creates (or extends) the guest cookie. Only in route handlers and server actions. */
export async function ensureCartOwner(): Promise<CartOwner> {
  const s = await readSession("customer");
  if (s) return { userId: s.user.id };
  const token = (await guestToken()) ?? randomToken();
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: PROD,
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
  return { guestId: sha256(token) };
}

/** Called right after a customer signs in. Never blocks the sign-in. */
export async function adoptGuestCart(userId: string): Promise<void> {
  const token = await guestToken();
  if (!token) return;
  try {
    await mergeGuestCart(sha256(token), userId);
    (await cookies()).delete(COOKIE);
  } catch (err) {
    console.error("guest bag not merged", err);
  }
}
