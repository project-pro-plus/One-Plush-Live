"use client";

/**
 * The visitor's cookie choice, kept in localStorage (never sent to our server).
 * Version bump = ask again (for example if a new kind of cookie is added).
 */
export type Consent = { analytics: boolean; marketing: boolean; at: number; v: 1 };

const KEY = "op_consent";
const OPEN = "op:cookie-settings";
const listeners = new Set<() => void>();
let cached: { raw: string | null; value: Consent | null } = { raw: null, value: null };

function read(): Consent | null {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return null;
  }
  if (raw === cached.raw) return cached.value;
  let value: Consent | null = null;
  try {
    const p = raw ? JSON.parse(raw) : null;
    if (p && p.v === 1 && typeof p.analytics === "boolean" && typeof p.marketing === "boolean") value = p;
  } catch {}
  cached = { raw, value };
  return value;
}

export const consentStore = {
  get: read,
  /** On the server and before hydration we don't know yet: show nothing. */
  getServer: () => undefined as Consent | null | undefined,
  subscribe(fn: () => void) {
    listeners.add(fn);
    const onStorage = (e: StorageEvent) => e.key === KEY && fn();
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(fn);
      window.removeEventListener("storage", onStorage);
    };
  },
  set(c: Omit<Consent, "at" | "v">) {
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...c, at: Date.now(), v: 1 }));
    } catch {}
    listeners.forEach((l) => l());
  },
};

/** The footer's "Cookie settings" link reopens the panel. */
export const openCookieSettings = () => window.dispatchEvent(new Event(OPEN));
export const onOpenCookieSettings = (fn: () => void) => {
  window.addEventListener(OPEN, fn);
  return () => window.removeEventListener(OPEN, fn);
};
