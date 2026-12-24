import { type NextRequest } from "next/server";
import { applyCartOp, CartError, getCartView } from "@/lib/cart/service";
import { currentCartOwner, ensureCartOwner } from "@/lib/cart/session";
import { EMPTY_CART } from "@/lib/cart/types";
import { isDbConfigured } from "@/lib/db/connect";
import { assertSameOrigin, errorResponse, HttpError } from "@/lib/security/http";
import { rateLimit } from "@/lib/security/rate-limit";
import { clientIp } from "@/lib/security/request";
import { cartOpSchema } from "@/lib/validation/checkout";

const PRIVATE = { headers: { "Cache-Control": "private, no-store" } };

/** The current shopper's bag, priced now. */
export async function GET() {
  try {
    return Response.json(isDbConfigured() ? await getCartView(await currentCartOwner()) : EMPTY_CART, PRIVATE);
  } catch (err) {
    return errorResponse(err);
  }
}

/** One change to the bag; answers with the whole bag, re-priced. */
export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req);
    const ip = clientIp(req.headers);
    if (!(await rateLimit("cart", ip)).ok) throw new HttpError(429, "That’s a lot of changes. Please wait a minute.");
    const op = cartOpSchema.safeParse(await req.json().catch(() => null));
    if (!op.success) throw new HttpError(400, op.error.issues[0]?.message ?? "Please try again.");
    if (op.data.op === "coupon" && op.data.code && !(await rateLimit("coupon", ip)).ok)
      throw new HttpError(429, "Too many codes tried. Please wait a few minutes.");
    return Response.json(await applyCartOp(await ensureCartOwner(), op.data), PRIVATE);
  } catch (err) {
    return errorResponse(err instanceof CartError ? new HttpError(409, err.message) : err);
  }
}
