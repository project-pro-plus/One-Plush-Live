"use client";

import { useSyncExternalStore } from "react";

/** Tiny localStorage-backed store with React bindings (guest wishlist, recently viewed, recent searches). */
export function createLocalStore<T>(key: string, initial: T, validate: (v: unknown) => v is T) {
  let state: T = initial;
  let hydrated = false;
  const listeners = new Set<() => void>();

  function hydrate() {
    if (hydrated || typeof window === "undefined") return;
    hydrated = true;
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (validate(parsed)) state = parsed;
      }
    } catch {
      /* corrupted or blocked storage — start empty */
    }
    window.addEventListener("storage", (e) => {
      if (e.key !== key) return;
      try {
        const parsed: unknown = e.newValue ? JSON.parse(e.newValue) : initial;
        state = validate(parsed) ? parsed : initial;
      } catch {
        state = initial;
      }
      listeners.forEach((l) => l());
    });
  }

  function set(updater: (prev: T) => T) {
    hydrate();
    state = updater(state);
    try {
      window.localStorage.setItem(key, JSON.stringify(state));
    } catch {
      /* storage full / private mode — keep in memory */
    }
    listeners.forEach((l) => l());
  }

  function subscribe(listener: () => void) {
    hydrate();
    listeners.add(listener);
    // Notify once so components re-read after hydration.
    queueMicrotask(listener);
    return () => listeners.delete(listener);
  }

  function useStore(): T {
    return useSyncExternalStore(
      subscribe,
      () => state,
      () => initial,
    );
  }

  return {
    useStore,
    set,
    get: () => {
      hydrate();
      return state;
    },
  };
}
