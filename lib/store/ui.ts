"use client";

import { useSyncExternalStore } from "react";

/** Which global overlay is open (mini-cart, search, mobile menu). In-memory only. */
type Overlay = "bag" | "search" | "menu" | null;

let current: Overlay = null;
const listeners = new Set<() => void>();

export function openOverlay(o: Overlay) {
  current = o;
  listeners.forEach((l) => l());
}

export function useOverlay(): Overlay {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => null,
  );
}
