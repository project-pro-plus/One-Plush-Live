/**
 * Atlas Search index for products — created/updated by `npm run seed`
 * (scripts/seed.ts → ensureSearchIndex). Atlas builds it in the background
 * (usually under a minute); until it's ready, search uses the fallback matcher.
 *
 * - title / brandName: full-text + edge n-gram autocomplete (instant search, typos)
 * - tags, shortDescription, categoryPaths: full-text ("serum" finds skincare/serums)
 * - status: exact-match filter (only active products are searchable)
 */
export const PRODUCT_SEARCH_INDEX = {
  name: "product_search",
  definition: {
    mappings: {
      dynamic: false,
      fields: {
        title: [
          { type: "string", analyzer: "lucene.english" },
          { type: "autocomplete", tokenization: "edgeGram", minGrams: 2, maxGrams: 15, foldDiacritics: true },
        ],
        brandName: [
          { type: "string" },
          { type: "autocomplete", tokenization: "edgeGram", minGrams: 2, maxGrams: 15, foldDiacritics: true },
        ],
        tags: { type: "string" },
        shortDescription: { type: "string", analyzer: "lucene.english" },
        categoryPaths: { type: "string" },
        status: { type: "token" },
      },
    },
  },
} as const;
