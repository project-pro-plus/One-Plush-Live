/**
 * Listing filters ⇄ URL search params. Client-safe (used by the filter UI and the server).
 *
 * Everything is whitelisted: unknown keys are ignored, values must match a strict
 * pattern and are capped in number and length, so nothing from the URL reaches a
 * database query unchecked.
 */

export const PAGE_SIZE = 24;

export const SORTS = {
  featured: "Featured",
  new: "Newest",
  best: "Best selling",
  "price-asc": "Price: low to high",
  "price-desc": "Price: high to low",
  rating: "Top rated",
} as const;
export type Sort = keyof typeof SORTS;

/** Search results default to relevance; it's only offered when there is a query. */
export type SortOrRelevance = Sort | "relevance";

export type Filters = {
  cat: string[];
  brand: string[];
  /** Filter attribute key → chosen values. The attributes come from the database. */
  attrs: Record<string, string[]>;
  size: string[];
  avail: ("ready" | "preorder")[];
  sale: boolean;
  /** Minimum average rating (e.g. 4 → "4★ & up"). */
  rating: number | null;
  /** Rupees. */
  min: number | null;
  max: number | null;
  sort: SortOrRelevance;
  page: number;
  view: "grid" | "list";
};

/** The fixed scope of a listing page (from its route, not the query string). */
export type Scope = {
  categoryPath?: string;
  brandSlug?: string;
  flag?: "new" | "best" | "sale" | "preorder" | "ready";
  q?: string;
  /** A hand-picked collection (Admin → Catalogue → Collections). */
  collectionId?: string;
};

type Raw = Record<string, string | string[] | undefined>;

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SIZE = /^[\w .()+/-]{1,30}$/;
const MAX_VALUES = 20;

function list(raw: Raw, key: string, re: RegExp): string[] {
  const v = raw[key];
  const arr = Array.isArray(v) ? v : v == null ? [] : [v];
  const out: string[] = [];
  for (const s of arr) {
    if (typeof s !== "string" || s.length > 60 || !re.test(s) || out.includes(s)) continue;
    out.push(s);
    if (out.length >= MAX_VALUES) break;
  }
  return out;
}

function one(raw: Raw, key: string): string | undefined {
  const v = raw[key];
  return typeof v === "string" ? v : Array.isArray(v) ? v[0] : undefined;
}

function num(raw: Raw, key: string, lo: number, hi: number): number | null {
  const s = one(raw, key);
  if (!s || !/^\d{1,9}$/.test(s)) return null;
  const n = Number(s);
  return n >= lo && n <= hi ? n : null;
}

/** Names used in the address or the listing query for something else, so no filter attribute can take them. */
export const RESERVED_KEYS: readonly string[] = [
  ...["cat", "brand", "size", "avail", "sale", "rating", "min", "max", "sort", "page", "view", "q"],
  ...["skin", "pref", "price", "total", "results"],
];
/** Links shared or saved in menus before December 2026 use these short names. */
const OLD_NAMES: Record<string, string> = { "skin-type": "skin", preference: "pref" };

/** `attrKeys`: the filter attributes in the database. Anything else in the address is ignored. */
export function parseFilters(raw: Raw, opts: { hasQuery?: boolean; attrKeys?: string[] } = {}): Filters {
  const sortRaw = one(raw, "sort");
  const sort: SortOrRelevance =
    sortRaw && (Object.hasOwn(SORTS, sortRaw) || (sortRaw === "relevance" && opts.hasQuery))
      ? (sortRaw as SortOrRelevance)
      : opts.hasQuery
        ? "relevance"
        : "featured";
  let min = num(raw, "min", 0, 10_000_000);
  let max = num(raw, "max", 0, 10_000_000);
  if (min != null && max != null && min > max) [min, max] = [max, min];
  return {
    cat: list(raw, "cat", SLUG),
    brand: list(raw, "brand", SLUG),
    attrs: Object.fromEntries(
      (opts.attrKeys ?? []).flatMap((key) => {
        const old = OLD_NAMES[key];
        const values = list(raw, !(key in raw) && old ? old : key, SLUG);
        return values.length ? [[key, values]] : [];
      }),
    ),
    size: list(raw, "size", SIZE),
    avail: list(raw, "avail", /^(ready|preorder)$/) as Filters["avail"],
    sale: one(raw, "sale") === "1",
    rating: num(raw, "rating", 1, 5),
    min,
    max,
    sort,
    page: num(raw, "page", 1, 500) ?? 1,
    view: one(raw, "view") === "list" ? "list" : "grid",
  };
}

const FIXED = ["cat", "brand", "size", "avail"] as const;
const isFixed = (key: string): key is (typeof FIXED)[number] => (FIXED as readonly string[]).includes(key);

/** Values chosen for a facet, whether it is a fixed one or a filter attribute. */
export const chosen = (f: Filters, key: string): string[] => (isFixed(key) ? f[key] : (f.attrs[key] ?? []));
/** The change that sets a facet's values. */
export const choose = (f: Filters, key: string, values: string[]): Partial<Filters> =>
  isFixed(key) ? { [key]: values } : { attrs: { ...f.attrs, [key]: values } };
/** The change that removes every refinement. */
export const NO_FILTERS: Partial<Filters> = {
  cat: [],
  brand: [],
  attrs: {},
  size: [],
  avail: [],
  sale: false,
  rating: null,
  min: null,
  max: null,
};
const multi = (f: Filters) => ["cat", "brand", ...Object.keys(f.attrs).sort(), "size", "avail"];

/** Canonical query string (stable order, defaults omitted) — also the cache key shape. */
export function toSearchParams(f: Filters, opts: { q?: string; hasQuery?: boolean } = {}): URLSearchParams {
  const sp = new URLSearchParams();
  if (opts.q) sp.set("q", opts.q);
  for (const k of multi(f)) for (const v of [...chosen(f, k)].sort()) sp.append(k, v);
  if (f.sale) sp.set("sale", "1");
  if (f.rating) sp.set("rating", String(f.rating));
  if (f.min != null) sp.set("min", String(f.min));
  if (f.max != null) sp.set("max", String(f.max));
  if (f.sort !== (opts.hasQuery ? "relevance" : "featured")) sp.set("sort", f.sort);
  if (f.view === "list") sp.set("view", "list");
  if (f.page > 1) sp.set("page", String(f.page));
  return sp;
}

/** Number of active refinements (for the "Filters (3)" button). */
export function activeCount(f: Filters): number {
  return (
    multi(f).reduce((n, k) => n + chosen(f, k).length, 0) +
    (f.sale ? 1 : 0) +
    (f.rating ? 1 : 0) +
    (f.min != null || f.max != null ? 1 : 0)
  );
}

/** Turns a facet value slug into a label when no attribute label exists ("fine-lines" → "Fine lines"). */
export function humanize(v: string): string {
  return v.replace(/-/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}
