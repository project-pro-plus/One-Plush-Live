import { describe, expect, it } from "vitest";
import { artFor } from "@/lib/catalog/art";
import { filterValuesOf, valuesFor } from "@/lib/catalog/filter-values";
import { NO_FILTERS, activeCount, choose, chosen, humanize, parseFilters, toSearchParams } from "@/lib/catalog/filters";
import { nearlyStarts, searchTerms } from "@/lib/catalog/search-terms";
import { productLd } from "@/lib/seo/product-ld";
import { mainNav } from "@/lib/nav";
import type { ProductDetail } from "@/lib/catalog/types";

const toRaw = (sp: URLSearchParams) => {
  const raw: Record<string, string | string[]> = {};
  for (const k of new Set(sp.keys())) {
    const all = sp.getAll(k);
    raw[k] = all.length > 1 ? all : all[0];
  }
  return raw;
};

describe("listing filters", () => {
  it("uses defaults for an empty URL and keeps the URL clean", () => {
    const f = parseFilters({});
    expect(f).toMatchObject({ sort: "featured", page: 1, view: "grid", sale: false, min: null });
    expect(activeCount(f)).toBe(0);
    expect(toSearchParams(f).toString()).toBe("");
  });

  it("round-trips through the URL", () => {
    const f = parseFilters({
      brand: ["laneige", "the-ordinary"],
      size: "30 ml",
      avail: "preorder",
      sale: "1",
      rating: "4",
      min: "1000",
      max: "9000",
      sort: "price-asc",
      page: "3",
      view: "list",
    });
    expect(parseFilters(toRaw(toSearchParams(f)))).toEqual(f);
    expect(activeCount(f)).toBe(7);
  });

  it("filters by the attributes in the database, and ignores anything else in the address", () => {
    const attrKeys = ["skin-type", "coverage"];
    const f = parseFilters({ coverage: ["full", "$ne"], skin: "dry", fbclid: "abc", concern: "dryness" }, { attrKeys });
    // "skin" is the short name older links use.
    expect(f.attrs).toEqual({ "skin-type": ["dry"], coverage: ["full"] });
    expect(toSearchParams(f).toString()).toBe("coverage=full&skin-type=dry");
    expect(activeCount(f)).toBe(2);
    expect(chosen({ ...f, ...choose(f, "coverage", ["sheer"]) }, "coverage")).toEqual(["sheer"]);
    expect(activeCount({ ...f, ...NO_FILTERS })).toBe(0);
  });

  it("reads filter values of older products", () => {
    const attributes = { skinTypes: ["dry"], finish: ["matte"] };
    expect(filterValuesOf({ attributes })).toEqual(["skin-type:dry", "finish:matte"]);
    expect(filterValuesOf({ attributes, filterValues: [] })).toEqual([]);
    expect(valuesFor(["skin-type:dry", "skin:x"], "skin-type")).toEqual(["dry"]);
  });

  it("gives the same URL whatever order values were picked in", () => {
    const a = toSearchParams(parseFilters({ brand: ["b", "a"] })).toString();
    expect(a).toBe(toSearchParams(parseFilters({ brand: ["a", "b"] })).toString());
  });

  it("drops anything that isn't a plain slug", () => {
    const f = parseFilters({
      brand: ["$ne", '{"$gt":""}', "../x", "UPPER", "a".repeat(61), "ok"],
      avail: "everything",
      sort: "constructor",
      page: "-1",
      min: "1e9",
      "brand[$ne]": "x",
    });
    expect(f.brand).toEqual(["ok"]);
    expect(f.avail).toEqual([]);
    expect(f.sort).toBe("featured");
    expect(f.page).toBe(1);
    expect(f.min).toBeNull();
  });

  it("caps the number of values", () => {
    expect(parseFilters({ brand: Array.from({ length: 100 }, (_, i) => `b${i}`) }).brand).toHaveLength(20);
  });

  it("swaps a reversed price range", () => {
    expect(parseFilters({ min: "900", max: "100" })).toMatchObject({ min: 100, max: 900 });
  });

  it("offers relevance only when searching", () => {
    expect(parseFilters({ sort: "relevance" }).sort).toBe("featured");
    expect(parseFilters({}, { hasQuery: true }).sort).toBe("relevance");
  });

  it("humanizes slugs", () => expect(humanize("fine-lines")).toBe("Fine lines"));
});

describe("menu links", () => {
  it("only use filters the listing pages understand", () => {
    const hrefs = JSON.stringify(mainNav).match(/"href":"[^"]*\?[^"]*"/g) ?? [];
    expect(hrefs.length).toBeGreaterThan(0);
    const attrKeys = ["skin-type", "concern", "finish", "preference"]; // as seeded
    for (const h of hrefs) {
      const url = new URL(h.slice(8, -1), "https://x.test");
      if (url.pathname === "/search") expect(url.searchParams.get("q")).toBeTruthy();
      else expect(activeCount(parseFilters(toRaw(url.searchParams), { attrKeys })), h).toBeGreaterThan(0);
    }
  });
});

describe("illustrations", () => {
  it("are stable per product and follow the category and color", () => {
    const spec = { slug: "x", categoryPath: "makeup/lips" };
    expect(artFor(spec)).toEqual(artFor(spec));
    expect(artFor(spec).shape).toBe("lipstick");
    expect(artFor({ ...spec, colorHex: "#aa3344" }).tint).toBe("#aa3344");
  });
});

describe("product structured data", () => {
  const base = {
    slug: "x",
    title: "X",
    brandName: "B",
    shortDescription: "s",
    description: "d",
    images: [],
    availability: "ready",
    reviewCount: 0,
    rating: 0,
    variants: [
      { sku: "A", label: "", priceCents: 123450, available: 2 },
      { sku: "B", label: "Rose", priceCents: 100000, available: 0 },
    ],
  } as unknown as ProductDetail;

  it("lists price in rupees and stock per variant, with no invented rating", () => {
    const ld = productLd(base);
    expect(ld.offers[0]).toMatchObject({ price: "1234.50", priceCurrency: "LKR" });
    expect(ld.offers[0].availability).toMatch(/InStock$/);
    expect(ld.offers[1].availability).toMatch(/OutOfStock$/);
    expect(ld).not.toHaveProperty("aggregateRating");
  });

  it("marks pre-orders and includes real ratings", () => {
    const ld = productLd({ ...base, availability: "preorder", reviewCount: 3, rating: 4.7 });
    expect(ld.offers[1].availability).toMatch(/PreOrder$/);
    expect(ld).toHaveProperty("aggregateRating.reviewCount", 3);
  });
});

describe("search terms", () => {
  it("ignores filler words and allows more typos in longer words", () => {
    expect(searchTerms("cream for the lip")).toEqual([
      { word: "cream", maxEdits: 1, synonyms: [] },
      { word: "lip", maxEdits: 0, synonyms: [] },
    ]);
    expect(searchTerms("niacinamide")[0].maxEdits).toBe(2);
    expect(searchTerms("the")).toHaveLength(1);
  });

  it("knows everyday words, and isn't fooled by object keys", () => {
    expect(searchTerms("Sunscreen")[0].synonyms).toContain("sun care");
    expect(searchTerms("constructor")[0].synonyms).toEqual([]);
  });

  it("matches names with one typo but not unrelated ones", () => {
    expect(nearlyStarts("Laneige", "lanege")).toBe(true);
    expect(nearlyStarts("Rare Beauty", "raer")).toBe(true);
    expect(nearlyStarts("The Ordinary", "ordnary")).toBe(true);
    expect(nearlyStarts("Moisturisers", "moisturizer")).toBe(true);
    expect(nearlyStarts("Serums", "lipstick")).toBe(false);
    expect(nearlyStarts("Fragrance", "ra")).toBe(false);
  });
});
