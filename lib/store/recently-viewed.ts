"use client";

import { createLocalStore } from "@/lib/store/local-store";

const MAX = 12;
const isSlugList = (v: unknown): v is string[] =>
  Array.isArray(v) && v.length <= 50 && v.every((s) => typeof s === "string" && /^[a-z0-9-]{1,120}$/.test(s));

const store = createLocalStore<string[]>("op.recent.v1", [], isSlugList);

export const useRecentlyViewed = store.useStore;

export function recordView(slug: string) {
  store.set((list) => [slug, ...list.filter((s) => s !== slug)].slice(0, MAX));
}
