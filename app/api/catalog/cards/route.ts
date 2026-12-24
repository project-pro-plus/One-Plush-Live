import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCardsBySlugs } from "@/lib/catalog/queries";

const Slugs = z
  .array(z.string().regex(/^[a-z0-9-]{1,120}$/))
  .min(1)
  .max(12);

/** Product cards by slug — used by "Recently viewed" (slugs live in the shopper's browser). */
export async function GET(req: NextRequest) {
  const parsed = Slugs.safeParse(req.nextUrl.searchParams.getAll("slug"));
  if (!parsed.success) return NextResponse.json({ products: [] }, { status: 400 });
  const products = await getCardsBySlugs(parsed.data);
  return NextResponse.json(
    { products },
    { headers: { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=3600" } },
  );
}
