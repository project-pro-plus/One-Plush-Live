import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { connectDb, isDbConfigured } from "@/lib/db/connect";
import { Product } from "@/models";
import { artFor } from "@/lib/catalog/art";
import { nearlyStarts, searchTerms, type SearchTerm } from "@/lib/catalog/search-terms";
import { TAGS } from "@/lib/catalog/tags";
import type { SearchSuggestions } from "@/lib/catalog/types";
import type { MediaAsset } from "@/lib/media/url";

/**
 * Product search.
 *
 * Primary: MongoDB Atlas Search index `product_search` (see search-index.ts) —
 * typo-tolerant (fuzzy) and prefix-aware (autocomplete), ranked by relevance.
 * Fallback: if the index doesn't exist yet (fresh cluster, local MongoDB), a
 * case-insensitive match on escaped words, so search always works.
 */

export const SEARCH_INDEX = "product_search";
export const MAX_QUERY = 80;

/** Trims, collapses whitespace, drops control characters and caps the length. */
export function normalizeQuery(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_QUERY);
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const TEXT_PATHS = ["title", "brandName", "tags", "shortDescription", "categoryPaths"];

/** One word of the query: found in any field, as a prefix (while typing), with typos, or by a synonym. */
function termClause({ word, maxEdits, synonyms }: SearchTerm) {
  const fuzzy = maxEdits ? { fuzzy: { maxEdits, prefixLength: 1 } } : {};
  const compoundWord = /[^\p{L}\p{N}]/u.test(word); // "k-beauty", "b5+" → keep the parts together
  return {
    compound: {
      should: [
        // Exact hits rank above typo matches.
        { phrase: { path: "title", query: word, score: { boost: { value: 6 } } } },
        { phrase: { path: ["brandName", "tags", "categoryPaths"], query: word, score: { boost: { value: 3 } } } },
        ...(compoundWord
          ? []
          : [
              { autocomplete: { path: "title", query: word, ...fuzzy, score: { boost: { value: 2 } } } },
              { autocomplete: { path: "brandName", query: word, ...fuzzy, score: { boost: { value: 2 } } } },
              { text: { path: TEXT_PATHS, query: word, ...fuzzy } },
            ]),
        ...synonyms.map((s) => ({ phrase: { path: TEXT_PATHS, query: s } })),
      ],
      minimumShouldMatch: 1,
    },
  };
}

function atlasStage(q: string, limit: number) {
  return [
    {
      $search: {
        index: SEARCH_INDEX,
        compound: {
          filter: [{ equals: { path: "status", value: "active" } }],
          must: searchTerms(q).map(termClause),
        },
      },
    },
    { $limit: limit },
  ];
}

function regexMatch(q: string) {
  return {
    status: "active",
    $and: searchTerms(q).map(({ word, synonyms }) => {
      const re = {
        $regex: [word, ...synonyms].map((w) => escapeRegex(w).replace(/ /g, "[ -]")).join("|"),
        $options: "i",
      };
      return { $or: TEXT_PATHS.map((path) => ({ [path]: re })) };
    }),
  };
}

/** After a failure, skip Atlas for a few minutes, then try again. */
let atlasRetryAt = 0;

async function runSearch<T>(q: string, limit: number, project: Record<string, 1>): Promise<T[]> {
  if (Date.now() >= atlasRetryAt) {
    try {
      const rows = await Product.aggregate<T>([...atlasStage(q, limit), { $project: project }]);
      // Atlas returns nothing (not an error) while the index is missing or building → try the fallback too.
      if (rows.length) return rows;
    } catch (err) {
      console.warn("Atlas Search unavailable, using fallback search:", String(err).slice(0, 160));
      atlasRetryAt = Date.now() + 5 * 60_000;
    }
  }
  return Product.aggregate<T>([{ $match: regexMatch(q) }, { $limit: limit }, { $project: project }]);
}

/** Ranked product ids for a query (used by /search with filters on top). */
export async function searchProductIds(rawQuery: string): Promise<string[]> {
  "use cache";
  cacheTag(TAGS.products, TAGS.search);
  cacheLife("hours");
  const q = normalizeQuery(rawQuery);
  if (q.length < 2 || !isDbConfigured()) return [];
  await connectDb();
  const rows = await runSearch<{ _id: unknown }>(q, 200, { _id: 1 });
  return rows.map((r) => String(r._id));
}

type SuggestRow = {
  slug: string;
  title: string;
  brandName: string;
  categoryPaths: string[];
  priceFromCents: number;
  variants: { priceCents: number; active: boolean; shade?: { hex?: string } }[];
  images?: (Omit<MediaAsset, "blurDataURL" | "alt"> & { blurDataURL?: string; alt?: string })[];
};

/** Instant-search overlay: a few products, brands and categories. */
export async function getSuggestions(
  rawQuery: string,
  brands: { slug: string; name: string }[],
  categories: { path: string; name: string; parent: string | null }[],
): Promise<SearchSuggestions> {
  "use cache";
  cacheTag(TAGS.products, TAGS.search, TAGS.brands, TAGS.categories);
  cacheLife("hours");
  const q = normalizeQuery(rawQuery);
  const empty: SearchSuggestions = { products: [], brands: [], categories: [] };
  if (q.length < 2 || !isDbConfigured()) return empty;
  await connectDb();
  const rows = await runSearch<SuggestRow>(q, 6, {
    slug: 1,
    title: 1,
    brandName: 1,
    categoryPaths: 1,
    priceFromCents: 1,
    variants: 1,
    images: 1,
  });
  return {
    products: rows.map((r) => {
      const active = r.variants.filter((v) => v.active);
      const leaf = [...r.categoryPaths].sort((a, b) => b.length - a.length)[0] ?? "";
      const img = r.images?.[0];
      return {
        slug: r.slug,
        title: r.title,
        brandName: r.brandName,
        priceCents: r.priceFromCents,
        priceVaries: new Set(active.map((v) => v.priceCents)).size > 1,
        image: img ? { ...img, blurDataURL: img.blurDataURL ?? "", alt: img.alt ?? "" } : null,
        art: artFor({ slug: r.slug, categoryPath: leaf, shadeHex: active[0]?.shade?.hex }),
      };
    }),
    brands: brands.filter((b) => nearlyStarts(b.name, q)).slice(0, 4),
    categories: categories.filter((c) => nearlyStarts(c.name, q)).slice(0, 5),
  };
}
