import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { Types, trusted, type PipelineStage } from "mongoose";
import { connectDb, isDbConfigured } from "@/lib/db/connect";
import { Attribute, Brand, Category, DeliveryZone, Product, ProductCollection, Review } from "@/models";
import { toAsset as asset, type ImageRef } from "@/lib/media/ref";
import { artFor } from "@/lib/catalog/art";
import { PAGE_SIZE, chosen, humanize, type Filters, type Scope } from "@/lib/catalog/filters";
import { filterValue, filterValuesOf, valuesFor, type FilterAttribute } from "@/lib/catalog/filter-values";
import { searchProductIds } from "@/lib/catalog/search";
import { TAGS } from "@/lib/catalog/tags";
import { variantLabel } from "@/lib/catalog/variant-base";
import { typeName, typesOf, valuesOf } from "@/lib/catalog/variant-types";
import { richOrPlain } from "@/lib/admin/html";
import { salePrice, type PromoRule } from "@/lib/cart/promotions";
import { getSaleRules } from "@/lib/promotions/rules";
import type {
  Badge,
  BrandSummary,
  CardProduct,
  CardVariant,
  CategoryNode,
  Crumb,
  DeliveryZoneInfo,
  Facet,
  ListingResult,
  PdpVariant,
  ProductDetail,
  ReviewView,
} from "@/lib/catalog/types";
import { MEDIA_BASE, type MediaAsset } from "@/lib/media/url";
import { VIDEO_KEY } from "@/lib/media/video";

/**
 * Catalogue reads. Every function is a `use cache` scope tagged with what it
 * depends on, so the admin (Phase 7) can refresh exactly what changed with
 * updateTag(TAGS.products) etc. Results are plain objects (no Mongoose docs).
 *
 * Without MONGODB_URI the store renders empty states instead of crashing.
 */

/* ───────────────────────────── mapping helpers ───────────────────────────── */

type LeanVariant = {
  _id: Types.ObjectId;
  sku: string;
  name?: string | null;
  color?: { name?: string | null; hex?: string | null } | null;
  size?: string | null;
  options?: { key: string; value: string }[] | null;
  priceCents: number;
  compareAtCents?: number | null;
  stock: number;
  reserved: number;
  image?: ImageRef | null;
  isDefault: boolean;
  active: boolean;
  position: number;
};

type LeanProduct = {
  _id: Types.ObjectId;
  slug: string;
  title: string;
  brand: Types.ObjectId;
  categories?: Types.ObjectId[];
  brandName: string;
  categoryPaths: string[];
  images?: ImageRef[];
  variants: LeanVariant[];
  availability: "ready" | "preorder";
  flags?: { featured?: boolean; bestSeller?: boolean; newArrival?: boolean } | null;
  rating?: { average?: number; count?: number } | null;
};

const CARD_FIELDS =
  "slug title brand brandName categories categoryPaths images variants availability flags rating priceFromCents salesCount publishedAt";

/** The most specific category path ("skincare/serums" over "skincare"). */
const leafPath = (paths: string[]) => [...paths].sort((a, b) => b.length - a.length)[0] ?? "";

function activeVariants(p: LeanProduct): LeanVariant[] {
  return p.variants.filter((v) => v.active).sort((a, b) => a.position - b.position);
}

function cardVariant(v: LeanVariant): CardVariant {
  return {
    id: String(v._id),
    sku: v.sku,
    label: variantLabel(v),
    priceCents: v.priceCents,
    compareAtCents: v.compareAtCents != null && v.compareAtCents > v.priceCents ? v.compareAtCents : null,
    available: Math.max(0, v.stock - v.reserved),
  };
}

/**
 * Running sales (Admin → Promotions) shown as the price, with the usual price struck
 * through. The bag charges the same amount: the usual price, less the sale line.
 */
function withSales<P extends LeanProduct>(p: P, sales: PromoRule[]): P {
  if (!sales.length) return p;
  const base = { productId: String(p._id), brandId: String(p.brand), categoryIds: (p.categories ?? []).map(String) };
  return {
    ...p,
    variants: p.variants.map((v) => {
      const onSale = v.compareAtCents != null && v.compareAtCents > v.priceCents;
      const s = salePrice(sales, { ...base, unitPriceCents: v.priceCents, onSale });
      return s ? { ...v, priceCents: s.priceCents, compareAtCents: Math.max(v.priceCents, v.compareAtCents ?? 0) } : v;
    }),
  };
}

function toCard(p: LeanProduct, brandSlugs: Map<string, string>): CardProduct {
  const variants = activeVariants(p);
  const all = variants.length ? variants : p.variants;
  const def = all.find((v) => v.isDefault) ?? all[0];
  const cheapest = all.reduce((a, b) => (b.priceCents < a.priceCents ? b : a), all[0]);
  const prices = new Set(all.map((v) => v.priceCents));
  const anyAvailable = all.some((v) => v.stock - v.reserved > 0);

  const reduced = (v: (typeof all)[number]) => v.compareAtCents != null && v.compareAtCents > v.priceCents;

  const badges: Badge[] = [];
  // The card shows the lowest price; when only another size/color is reduced, say so.
  if (!reduced(cheapest) && all.some(reduced)) badges.push("offer");
  if (p.flags?.newArrival) badges.push("new");
  if (p.availability === "preorder") badges.push("pre-order");
  else if (!anyAvailable) badges.push("sold-out");
  if (p.flags?.bestSeller) badges.push("best-seller");

  const colors: { name: string; hex: string }[] = [];
  for (const v of all) {
    if (v.color?.hex && !colors.some((c) => c.hex === v.color!.hex)) {
      colors.push({ name: v.color.name ?? "", hex: v.color.hex });
    }
  }
  const sizes = [...new Set(all.map((v) => v.size).filter(Boolean))] as string[];
  const categoryPath = leafPath(p.categoryPaths);

  return {
    id: String(p._id),
    slug: p.slug,
    title: p.title,
    brandName: p.brandName,
    brandSlug: brandSlugs.get(String(p.brand)) ?? "",
    categoryPath,
    priceCents: cheapest.priceCents,
    compareAtCents: reduced(cheapest) ? (cheapest.compareAtCents ?? null) : null,
    priceVaries: prices.size > 1,
    rating: Math.round((p.rating?.average ?? 0) * 10) / 10,
    reviewCount: p.rating?.count ?? 0,
    badges,
    colors,
    size: sizes.length === 1 ? sizes[0] : sizes.length > 1 ? `${sizes.length} sizes` : null,
    variantCount: all.length,
    defaultVariant: cardVariant(def),
    availability: p.availability,
    image: asset(p.images?.[0]),
    hoverImage: asset(p.images?.[1]),
    art: artFor({ slug: p.slug, categoryPath, colorHex: def.color?.hex }),
  };
}

/* ───────────────────────────── brands & categories ───────────────────────────── */

export async function getBrands(): Promise<BrandSummary[]> {
  "use cache";
  cacheTag(TAGS.brands, TAGS.products);
  cacheLife("days");
  if (!isDbConfigured()) return [];
  await connectDb();
  const [brands, counts] = await Promise.all([
    Brand.find({ active: true }).sort({ name: 1 }).lean(),
    Product.aggregate<{ _id: Types.ObjectId; n: number }>([
      { $match: { status: "active" } },
      { $group: { _id: "$brand", n: { $sum: 1 } } },
    ]),
  ]);
  const byId = new Map(counts.map((c) => [String(c._id), c.n]));
  return brands.map((b) => ({
    slug: b.slug,
    name: b.name,
    origin: b.origin ?? null,
    country: b.country ?? null,
    description: b.description ?? null,
    logo: asset(b.logo as ImageRef | undefined),
    banner: asset(b.banner as ImageRef | undefined),
    featured: !!b.featured,
    position: b.position ?? 0,
    productCount: byId.get(String(b._id)) ?? 0,
  }));
}

async function brandMaps() {
  "use cache";
  cacheTag(TAGS.brands);
  cacheLife("days");
  if (!isDbConfigured()) return { idToSlug: [] as [string, string][], slugToId: [] as [string, string][] };
  await connectDb();
  const brands = await Brand.find({}, "slug").lean();
  return {
    idToSlug: brands.map((b) => [String(b._id), b.slug] as [string, string]),
    slugToId: brands.map((b) => [b.slug, String(b._id)] as [string, string]),
  };
}

export async function getBrand(slug: string): Promise<BrandSummary | null> {
  return (await getBrands()).find((b) => b.slug === slug) ?? null;
}

/** Active category tree with product counts (counts include sub-categories). */
export async function getCategoryTree(): Promise<CategoryNode[]> {
  "use cache";
  cacheTag(TAGS.categories, TAGS.products);
  cacheLife("days");
  if (!isDbConfigured()) return [];
  await connectDb();
  const [cats, counts] = await Promise.all([
    Category.find({ active: true }).sort({ level: 1, position: 1 }).lean(),
    Product.aggregate<{ _id: string; n: number }>([
      { $match: { status: "active" } },
      { $unwind: "$categoryPaths" },
      { $group: { _id: "$categoryPaths", n: { $sum: 1 } } },
    ]),
  ]);
  const n = new Map(counts.map((c) => [c._id, c.n]));
  const nodes = new Map<string, CategoryNode>();
  const roots: CategoryNode[] = [];
  for (const c of cats) {
    const node: CategoryNode = {
      id: String(c._id),
      name: c.name,
      slug: c.slug,
      path: c.path,
      level: c.level,
      description: c.description ?? null,
      image: asset(c.image as ImageRef | undefined),
      banner: asset(c.banner as ImageRef | undefined),
      children: [],
      productCount: n.get(c.path) ?? 0,
    };
    nodes.set(String(c._id), node);
    const parent = c.parent ? nodes.get(String(c.parent)) : undefined;
    if (parent) parent.children.push(node);
    else if (!c.parent) roots.push(node);
  }
  return roots;
}

export async function getCategory(path: string): Promise<{ node: CategoryNode; crumbs: Crumb[] } | null> {
  const tree = await getCategoryTree();
  const crumbs: Crumb[] = [];
  let level = tree;
  let found: CategoryNode | undefined;
  for (const seg of path.split("/")) {
    found = level.find((c) => c.slug === seg);
    if (!found) return null;
    crumbs.push({ name: found.name, href: `/c/${found.path}` });
    level = found.children;
  }
  return found ? { node: found, crumbs } : null;
}

export async function allCategoryPaths(): Promise<string[]> {
  const out: string[] = [];
  const walk = (nodes: CategoryNode[]) => nodes.forEach((c) => (out.push(c.path), walk(c.children)));
  walk(await getCategoryTree());
  return out;
}

/** Every filter attribute with its values, in the order set in the admin. */
export async function getFilterAttributes(): Promise<FilterAttribute[]> {
  "use cache";
  cacheTag(TAGS.attributes);
  cacheLife("days");
  if (!isDbConfigured()) return [];
  await connectDb();
  const attrs = await Attribute.find({ kind: "filter" }).sort({ position: 1, name: 1 }).lean();
  return attrs.map((a) => ({
    key: a.key,
    name: a.name,
    values: a.values.map((v) => ({ value: v.value, label: v.label })),
  }));
}

/** Shopper-facing names of the variant types: "Size (ml)" reads "Size", as the value already says ml. */
async function variantTypeNames(): Promise<Record<string, string>> {
  "use cache";
  cacheTag(TAGS.attributes);
  cacheLife("days");
  if (!isDbConfigured()) return {};
  await connectDb();
  const attrs = await Attribute.find({ kind: "variant" }).select("key name").lean();
  return Object.fromEntries(attrs.map((a) => [a.key, a.name]));
}
const shortName = (name: string) => name.replace(/\s*\([^)]*\)\s*$/, "") || name;

/* ───────────────────────────── listing ───────────────────────────── */

const SORT_STAGE: Record<string, Record<string, 1 | -1>> = {
  featured: { "flags.featured": -1, "flags.bestSeller": -1, salesCount: -1, publishedAt: -1, _id: 1 },
  new: { publishedAt: -1, _id: 1 },
  best: { salesCount: -1, "flags.bestSeller": -1, _id: 1 },
  "price-asc": { priceFromCents: 1, _id: 1 },
  "price-desc": { priceFromCents: -1, _id: 1 },
  rating: { "rating.average": -1, "rating.count": -1, _id: 1 },
  relevance: { _rank: 1, _id: 1 },
};

const EMPTY: ListingResult = {
  products: [],
  total: 0,
  page: 1,
  pages: 1,
  facets: [],
  price: { min: 0, max: 0 },
  toggles: { sale: 0, rating4: 0 },
};

/**
 * One listing query for every product grid (category, brand, offers, new in,
 * search …). Facet counts are "disjunctive": each facet is counted with every
 * OTHER active filter applied, so picking one brand still shows the others.
 */
export async function getListing(scope: Scope, f: Filters): Promise<ListingResult> {
  "use cache";
  cacheTag(TAGS.products, TAGS.attributes);
  cacheLife("hours");
  if (!isDbConfigured()) return EMPTY;
  await connectDb();

  const { idToSlug, slugToId } = await brandMaps();
  const brandSlugs = new Map(idToSlug);
  const brandIds = new Map(slugToId);

  // ── Fixed scope (from the route) ──
  const base: Record<string, unknown> = { status: "active" };
  let searchIds: Types.ObjectId[] | null = null;
  if (scope.categoryPath) base.categoryPaths = scope.categoryPath;
  if (scope.brandSlug) {
    const id = brandIds.get(scope.brandSlug);
    if (!id) return EMPTY;
    base.brand = new Types.ObjectId(id);
  }
  if (scope.flag === "new") base["flags.newArrival"] = true;
  if (scope.flag === "best") base["flags.bestSeller"] = true;
  if (scope.flag === "sale") base.onSale = true;
  if (scope.flag === "preorder") base.availability = "preorder";
  if (scope.flag === "ready") base.availability = "ready";
  if (scope.collectionId) {
    if (!/^[a-f0-9]{24}$/.test(scope.collectionId)) return EMPTY;
    base.collections = new Types.ObjectId(scope.collectionId);
  }
  if (scope.q) {
    searchIds = (await searchProductIds(scope.q)).map((id) => new Types.ObjectId(id));
    if (!searchIds.length) return EMPTY;
    base._id = { $in: searchIds };
  }

  // ── Refinements (from the URL, already whitelisted by parseFilters) ──
  const catPaths = f.cat.map((s) => (scope.categoryPath ? `${scope.categoryPath}/${s}` : s));
  const parts: Record<string, Record<string, unknown>> = {};
  if (catPaths.length) parts.cat = { categoryPaths: { $in: catPaths } };
  if (f.brand.length) {
    const ids = f.brand.map((s) => brandIds.get(s)).filter(Boolean) as string[];
    parts.brand = { brand: { $in: ids.map((id) => new Types.ObjectId(id)) } };
  }
  if (f.size.length) parts.size = { "variants.size": { $in: f.size } };
  if (f.avail.length) parts.avail = { availability: { $in: f.avail } };
  for (const [key, values] of Object.entries(f.attrs))
    if (values.length) parts[key] = { filterValues: { $in: values.map((v) => filterValue(key, v)) } };
  if (f.sale) parts.sale = { onSale: true };
  if (f.rating) parts.rating = { "rating.average": { $gte: f.rating } };
  if (f.min != null || f.max != null) {
    const range: Record<string, number> = {};
    if (f.min != null) range.$gte = f.min * 100;
    if (f.max != null) range.$lte = f.max * 100;
    parts.price = { priceFromCents: range };
  }
  const except = (k?: string) => ({
    $and: [
      base,
      ...Object.entries(parts)
        .filter(([key]) => key !== k)
        .map(([, v]) => v),
    ],
  });

  // Facet groupers. Category facet: sub-categories on a category page, top level elsewhere.
  const catDepth = scope.categoryPath ? scope.categoryPath.split("/").length + 1 : 1;
  const facetPipelines: Record<string, PipelineStage.FacetPipelineStage[]> = {
    cat: [
      { $match: except("cat") },
      { $unwind: "$categoryPaths" },
      {
        $match: {
          $expr: { $eq: [{ $size: { $split: ["$categoryPaths", "/"] } }, catDepth] },
          ...(scope.categoryPath ? { categoryPaths: { $regex: `^${escapeRegex(scope.categoryPath)}/` } } : {}),
        },
      },
      { $group: { _id: "$categoryPaths", count: { $sum: 1 } } },
    ],
    brand: [{ $match: except("brand") }, { $group: { _id: "$brand", count: { $sum: 1 } } }],
    avail: [{ $match: except("avail") }, { $group: { _id: "$availability", count: { $sum: 1 } } }],
    size: [
      { $match: except("size") },
      { $unwind: "$variants" },
      { $match: { "variants.active": true, "variants.size": { $nin: [null, ""] } } },
      { $group: { _id: { v: "$variants.size", p: "$_id" } } },
      { $group: { _id: "$_id.v", count: { $sum: 1 } } },
    ],
  };
  const attributes = await getFilterAttributes();
  for (const { key } of attributes) {
    facetPipelines[key] = [
      { $match: except(key) },
      { $unwind: "$filterValues" },
      { $match: { filterValues: { $regex: `^${escapeRegex(key)}:` } } },
      { $group: { _id: { v: "$filterValues", p: "$_id" } } },
      { $group: { _id: "$_id.v", count: { $sum: 1 } } },
    ];
  }

  const sortKey = f.sort === "relevance" && !searchIds ? "featured" : f.sort;
  const resultPipeline: PipelineStage.FacetPipelineStage[] = [
    { $match: except() },
    ...(searchIds ? [{ $addFields: { _rank: { $indexOfArray: [searchIds, "$_id"] } } }] : []),
    { $sort: SORT_STAGE[sortKey] },
    { $skip: (f.page - 1) * PAGE_SIZE },
    { $limit: PAGE_SIZE },
    { $project: Object.fromEntries(CARD_FIELDS.split(" ").map((k) => [k, 1])) },
  ];

  const [out] = await Product.aggregate<{
    results: LeanProduct[];
    total: { n: number }[];
    price: { min: number; max: number }[];
    [facet: string]: unknown;
  }>([
    { $match: base },
    {
      $facet: {
        results: resultPipeline,
        total: [{ $match: except() }, { $count: "n" }],
        price: [{ $group: { _id: null, min: { $min: "$priceFromCents" }, max: { $max: "$priceFromCents" } } }],
        saleCount: [{ $match: except("sale") }, { $match: { onSale: true } }, { $count: "n" }],
        rating4Count: [{ $match: except("rating") }, { $match: { "rating.average": { $gte: 4 } } }, { $count: "n" }],
        ...facetPipelines,
      },
    },
  ]);

  const total = out.total[0]?.n ?? 0;
  const tree = await getCategoryTree();
  const catNames = new Map<string, string>();
  const walk = (nodes: CategoryNode[]) => nodes.forEach((c) => (catNames.set(c.path, c.name), walk(c.children)));
  walk(tree);
  const brandNames = new Map((await getBrands()).map((b) => [b.slug, b.name]));

  const facetDefs: {
    key: string;
    label: string;
    label2?: (v: string) => string;
    value?: (id: string) => string;
    /** Values in the order to show them; otherwise alphabetical. */
    order?: string[];
  }[] = [
    {
      key: "cat",
      label: "Category",
      value: (p) => p.split("/").pop()!,
      label2: (p) => catNames.get(p) ?? humanize(p.split("/").pop()!),
    },
    {
      key: "brand",
      label: "Brand",
      value: (id) => brandSlugs.get(id) ?? "",
      label2: (id) => brandNames.get(brandSlugs.get(id) ?? "") ?? "",
    },
    ...attributes.map((a) => {
      const bare = (v: string) => v.slice(a.key.length + 1);
      return {
        key: a.key,
        label: a.name,
        value: bare,
        label2: (v: string) => a.values.find((x) => x.value === bare(v))?.label ?? humanize(bare(v)),
        order: a.values.map((x) => x.value),
      };
    }),
    { key: "size", label: "Size", label2: (v) => v },
    {
      key: "avail",
      label: "Availability",
      label2: (v) => (v === "preorder" ? "Pre-order" : "Ready to dispatch"),
    },
  ];

  const facets: Facet[] = [];
  for (const d of facetDefs) {
    if (d.key === "brand" && scope.brandSlug) continue;
    const rows = (out[d.key] as { _id: unknown; count: number }[] | undefined) ?? [];
    const values = rows
      .map((r) => {
        const id = String(r._id);
        return { value: d.value ? d.value(id) : id, label: d.label2 ? d.label2(id) : id, count: r.count };
      })
      .filter((v) => v.value && v.label)
      .sort((a, b) => {
        if (d.key === "size") return b.count - a.count;
        const at = (v: string) => (d.order?.includes(v) ? d.order.indexOf(v) : Infinity);
        return d.order && at(a.value) !== at(b.value) ? at(a.value) - at(b.value) : a.label.localeCompare(b.label);
      })
      .slice(0, d.key === "size" ? 12 : 40);
    // Keep already-selected values visible even if their count dropped to 0.
    for (const sel of chosen(f, d.key)) {
      if (!values.some((v) => v.value === sel))
        values.push({
          value: sel,
          label: d.order && d.label2 ? d.label2(filterValue(d.key, sel)) : humanize(sel),
          count: 0,
        });
    }
    if (values.length > 1 || chosen(f, d.key).length) facets.push({ key: d.key, label: d.label, values });
  }

  const p = out.price[0];
  const sales = await getSaleRules();
  return {
    products: out.results.map((r) => toCard(withSales(r, sales), brandSlugs)),
    total,
    page: f.page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    facets,
    price: { min: Math.floor((p?.min ?? 0) / 100), max: Math.ceil((p?.max ?? 0) / 100) },
    toggles: {
      // On /offers everything is on sale already, so the switch would do nothing.
      sale: scope.flag === "sale" ? 0 : ((out.saleCount as { n: number }[])[0]?.n ?? 0),
      rating4: (out.rating4Count as { n: number }[])[0]?.n ?? 0,
    },
  };
}

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Small rails (home page, "you may also like" …). */
export async function getProductRail(
  kind: "best" | "new" | "featured",
  limit = 10,
  opts: { categoryPath?: string; brandSlug?: string; exclude?: string } = {},
): Promise<CardProduct[]> {
  "use cache";
  cacheTag(TAGS.products);
  cacheLife("hours");
  if (!isDbConfigured()) return [];
  await connectDb();
  const { idToSlug, slugToId } = await brandMaps();
  const match: Record<string, unknown> = { status: "active" };
  if (kind === "best") match["flags.bestSeller"] = true;
  if (kind === "new") match["flags.newArrival"] = true;
  if (opts.categoryPath) match.categoryPaths = opts.categoryPath;
  if (opts.brandSlug) {
    const id = new Map(slugToId).get(opts.brandSlug);
    if (!id) return [];
    match.brand = new Types.ObjectId(id);
  }
  if (opts.exclude) match.slug = { $ne: opts.exclude };
  const sort = kind === "new" ? SORT_STAGE.new : kind === "best" ? SORT_STAGE.best : SORT_STAGE.featured;
  const rows = await Product.aggregate<LeanProduct>([
    { $match: match },
    { $sort: sort },
    { $limit: limit },
    { $project: Object.fromEntries(CARD_FIELDS.split(" ").map((k) => [k, 1])) },
  ]);
  const sales = await getSaleRules();
  return rows.map((r) => toCard(withSales(r, sales), new Map(idToSlug)));
}

export type CollectionSummary = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  banner: MediaAsset | null;
  seo: { title?: string; description?: string; noindex?: boolean };
};

/** An active hand-picked collection. */
export async function getCollection(slug: string): Promise<CollectionSummary | null> {
  "use cache";
  cacheTag(TAGS.collections);
  cacheLife("days");
  if (!isDbConfigured() || !/^[a-z0-9-]{1,100}$/.test(slug)) return null;
  await connectDb();
  const c = await ProductCollection.findOne({ slug, active: true }).lean();
  if (!c) return null;
  return {
    id: String(c._id),
    slug: c.slug,
    name: c.name,
    description: c.description ?? null,
    banner: asset(c.banner as ImageRef | undefined),
    seo: { title: c.seo?.title ?? undefined, description: c.seo?.description ?? undefined, noindex: !!c.seo?.noindex },
  };
}

/** Cards by slug, in the given order (recently viewed, wishlist). */
export async function getCardsBySlugs(slugs: string[]): Promise<CardProduct[]> {
  "use cache";
  cacheTag(TAGS.products);
  cacheLife("hours");
  if (!isDbConfigured() || !slugs.length) return [];
  await connectDb();
  const { idToSlug } = await brandMaps();
  const rows = await Product.aggregate<LeanProduct>([
    { $match: { status: "active", slug: { $in: slugs } } },
    { $project: Object.fromEntries(CARD_FIELDS.split(" ").map((k) => [k, 1])) },
  ]);
  const sales = await getSaleRules();
  const map = new Map(rows.map((r) => [r.slug, toCard(withSales(r, sales), new Map(idToSlug))]));
  return slugs.map((s) => map.get(s)).filter((c): c is CardProduct => !!c);
}

/* ───────────────────────────── product detail ───────────────────────────── */

export async function getProduct(slug: string): Promise<ProductDetail | null> {
  "use cache";
  cacheTag(TAGS.products, TAGS.product(slug), TAGS.attributes);
  cacheLife("hours");
  if (!isDbConfigured()) return null;
  await connectDb();
  const p = await Product.findOne({ slug, status: "active" }).lean();
  if (!p) return null;
  const { idToSlug } = await brandMaps();
  const sales = await getSaleRules();
  const lp = withSales(p as unknown as LeanProduct, sales);
  const card = toCard(lp, new Map(idToSlug));
  const raw = p as unknown as LeanProduct;
  const saleRule =
    raw.variants
      .filter((v) => v.active)
      .map((v) =>
        salePrice(sales, {
          productId: String(raw._id),
          brandId: String(raw.brand),
          categoryIds: (raw.categories ?? []).map(String),
          unitPriceCents: v.priceCents,
          onSale: v.compareAtCents != null && v.compareAtCents > v.priceCents,
        }),
      )
      .find(Boolean)?.rule ?? null;
  const types = typesOf(p);
  const names = await variantTypeNames();
  const variants: PdpVariant[] = activeVariants(lp).map((v) => {
    const values = valuesOf(v, types);
    return {
      ...cardVariant(v),
      color: v.color?.name ? { name: v.color.name, hex: v.color.hex ?? null } : null,
      options: types.flatMap((key) =>
        values[key] ? [{ key, name: shortName(names[key] ?? typeName(key)), value: values[key] }] : [],
      ),
      image: asset(v.image),
    };
  });
  const cat = await getCategory(card.categoryPath);
  const filterValues = filterValuesOf(p);
  const { defaultVariant, ...rest } = card;
  return {
    ...rest,
    sale: saleRule
      ? {
          label: saleRule.label,
          endsAt: saleRule.endsAt ?? null,
          countdown: !!saleRule.endsAt,
        }
      : null,
    shortDescription: p.shortDescription ?? "",
    description: richOrPlain(p.description),
    howToUse: richOrPlain(p.howToUse),
    ingredients: p.ingredients ?? "",
    benefits: p.benefits ?? [],
    tags: p.tags ?? [],
    facts: (await getFilterAttributes()).flatMap((a) => {
      const own = valuesFor(filterValues, a.key);
      const values = a.values.filter((x) => own.includes(x.value)).map((x) => x.label);
      return values.length ? [{ name: a.name, values }] : [];
    }),
    images: (p.images ?? []).map((i) => asset(i as ImageRef)).filter((a): a is MediaAsset => !!a),
    videoUrl: safeVideoUrl(p.videoUrl),
    variants,
    defaultVariantId: defaultVariant.id,
    preOrderEtaDays: p.preOrderEtaDays ?? null,
    breadcrumb: cat?.crumbs ?? [],
    seo: {
      title: p.seo?.title ?? null,
      description: p.seo?.description ?? null,
      noindex: !!p.seo?.noindex,
    },
    updatedAt: (p.updatedAt ?? new Date(0)).toISOString(),
  };
}

/** Product videos are only played from our own media host (no third-party embeds / trackers). */
function safeVideoUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (VIDEO_KEY.test(url)) return `${MEDIA_BASE}/${url}`; // uploaded in the admin
  return url.startsWith(`${MEDIA_BASE}/`) && /\.(mp4|webm)(\?.*)?$/i.test(url) ? url : null;
}

/** Slugs to prerender at build time (best sellers + newest; others render on first visit). */
export async function getStaticProductSlugs(limit = 200): Promise<string[]> {
  "use cache";
  cacheTag(TAGS.products);
  cacheLife("hours");
  if (!isDbConfigured()) return [];
  await connectDb();
  const rows = await Product.find({ status: "active" }, "slug").sort(SORT_STAGE.featured).limit(limit).lean();
  return rows.map((r) => r.slug);
}

/** Every indexable product, for sitemap.xml (one sitemap file holds up to 50,000 URLs). */
export async function getSitemapProducts(): Promise<{ slug: string; updatedAt: string }[]> {
  "use cache";
  cacheTag(TAGS.products);
  cacheLife("hours");
  if (!isDbConfigured()) return [];
  await connectDb();
  const rows = await Product.find({ status: "active", "seo.noindex": trusted({ $ne: true }) }, "slug updatedAt")
    .sort({ _id: 1 })
    .limit(45_000)
    .lean();
  return rows.map((r) => ({ slug: r.slug, updatedAt: (r.updatedAt ?? new Date(0)).toISOString() }));
}

export async function getReviews(productId: string, limit = 20): Promise<ReviewView[]> {
  "use cache";
  cacheTag(TAGS.reviews(productId));
  cacheLife("hours");
  if (!isDbConfigured() || !Types.ObjectId.isValid(productId)) return [];
  await connectDb();
  const rows = await Review.find({ product: productId, status: "approved" })
    .sort({ helpfulCount: -1, createdAt: -1 })
    .limit(limit)
    .lean();
  return rows.map((r) => ({
    id: String(r._id),
    authorName: r.authorName,
    rating: r.rating,
    title: r.title ?? null,
    body: r.body,
    verifiedPurchase: !!r.verifiedPurchase,
    photos: (r.photos ?? []).map((ph) => asset(ph as ImageRef)).filter((a): a is MediaAsset => !!a),
    reply: r.reply?.body ?? null,
    createdAt: (r.createdAt ?? new Date(0)).toISOString(),
  }));
}

export async function getDeliveryZones(): Promise<DeliveryZoneInfo[]> {
  "use cache";
  cacheTag(TAGS.delivery);
  cacheLife("hours"); // rates can also change from the command line, which can't refresh this
  if (!isDbConfigured()) return [];
  await connectDb();
  const zones = await DeliveryZone.find({ active: true }).sort({ district: 1 }).lean();
  return zones.map((z) => ({
    district: z.district,
    feeCents: z.standard?.baseCents ?? 0,
    etaDays: z.standard?.etaDays ?? "2–4 working days",
    cod: !!z.codAvailable,
  }));
}
