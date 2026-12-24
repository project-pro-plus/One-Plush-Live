"use client";

import { useSyncExternalStore } from "react";
import { createLocalStore } from "@/lib/store/local-store";

/**
 * Guests: product slugs in this browser. Signed-in customers: stored with the account
 * and never written to this browser, so a shared computer doesn't keep them.
 */
const isSlugList = (v: unknown): v is string[] => Array.isArray(v) && v.every((s) => typeof s === "string");
const local = createLocalStore<string[]>("op.wishlist.v1", [], isSlugList);

let account: string[] | null = null; // null = guest
const listeners = new Set<() => void>();
const setAccount = (next: string[] | null) => {
  account = next;
  listeners.forEach((l) => l());
};

export function useWishlist(): string[] {
  const mine = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => account,
    () => null,
  );
  const guest = local.useStore();
  return mine ?? guest;
}

type Answer = { signedIn: boolean; slugs: string[] };
async function post(op: "add" | "remove" | "merge", slugs: string[]): Promise<Answer | null> {
  try {
    const res = await fetch("/api/wishlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ op, slugs }),
    });
    return res.ok ? ((await res.json()) as Answer) : null;
  } catch {
    return null;
  }
}

export async function toggleWishlist(slug: string) {
  if (!account) {
    local.set((list) => (list.includes(slug) ? list.filter((s) => s !== slug) : [slug, ...list].slice(0, 100)));
    return;
  }
  const before = account;
  const has = before.includes(slug);
  setAccount(has ? before.filter((s) => s !== slug) : [slug, ...before]);
  const answer = await post(has ? "remove" : "add", [slug]);
  setAccount(answer ? answer.slugs : before);
}

/** After load, sign-in and sign-out. A guest's hearts join the account on sign-in. */
export async function refreshWishlist() {
  try {
    const res = await fetch("/api/wishlist", { cache: "no-store" });
    if (!res.ok) return;
    let answer = (await res.json()) as Answer;
    if (answer.signedIn && local.get().length) {
      const merged = await post("merge", local.get().slice(0, 100));
      if (merged) {
        answer = merged;
        local.set(() => []);
      }
    }
    setAccount(answer.signedIn ? answer.slugs : null);
  } catch {
    /* offline: keep what we have */
  }
}
