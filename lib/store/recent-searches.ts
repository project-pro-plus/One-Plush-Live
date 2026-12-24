"use client";

import { createLocalStore } from "@/lib/store/local-store";

const MAX = 6;
const isList = (v: unknown): v is string[] =>
  Array.isArray(v) && v.length <= 20 && v.every((s) => typeof s === "string" && s.length <= 80);

/** Kept in this browser only. */
const store = createLocalStore<string[]>("op.searches.v1", [], isList);

export const useRecentSearches = store.useStore;

export function recordSearch(raw: string) {
  const q = raw.replace(/\s+/g, " ").trim().slice(0, 80);
  if (q.length < 2) return;
  store.set((list) => [q, ...list.filter((s) => s.toLowerCase() !== q.toLowerCase())].slice(0, MAX));
}

export function clearSearches() {
  store.set(() => []);
}
