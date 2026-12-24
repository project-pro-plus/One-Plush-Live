import { NextResponse, type NextRequest } from "next/server";
import { getBrands, getCategoryTree } from "@/lib/catalog/queries";
import { getSuggestions, normalizeQuery } from "@/lib/catalog/search";
import { rateLimit } from "@/lib/security/rate-limit";
import { clientIp } from "@/lib/security/request";
import type { CategoryNode, SearchSuggestions } from "@/lib/catalog/types";

const EMPTY: SearchSuggestions = { products: [], brands: [], categories: [] };

/** Instant suggestions for the search overlay: products, brands and categories. */
export async function GET(req: NextRequest) {
  const q = normalizeQuery(req.nextUrl.searchParams.get("q"));
  if (q.length < 2) return NextResponse.json(EMPTY);

  const limit = await rateLimit("search", clientIp(req.headers));
  if (!limit.ok) {
    return NextResponse.json(EMPTY, { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } });
  }

  const [brands, tree] = await Promise.all([getBrands(), getCategoryTree()]);
  const categories: { path: string; name: string; parent: string | null }[] = [];
  const walk = (nodes: CategoryNode[], parent: string | null) => {
    for (const n of nodes) {
      if (n.productCount > 0) categories.push({ path: n.path, name: n.name, parent });
      walk(n.children, n.name);
    }
  };
  walk(tree, null);

  const result = await getSuggestions(
    q.toLowerCase(),
    brands.filter((b) => b.productCount > 0).map((b) => ({ slug: b.slug, name: b.name })),
    categories,
  );
  return NextResponse.json(result, { headers: { "Cache-Control": "private, max-age=60" } });
}
