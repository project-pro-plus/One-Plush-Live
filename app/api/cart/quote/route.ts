import { type NextRequest } from "next/server";
import { getQuote } from "@/lib/cart/service";
import { currentCartOwner } from "@/lib/cart/session";
import { assertSameOrigin, errorResponse, HttpError } from "@/lib/security/http";
import { rateLimit } from "@/lib/security/rate-limit";
import { clientIp } from "@/lib/security/request";
import { quoteSchema } from "@/lib/validation/checkout";

/** Delivery cost, ways to pay and total for a district — worked out on the server. */
export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req);
    if (!(await rateLimit("cart", clientIp(req.headers))).ok) throw new HttpError(429, "Please wait a minute.");
    const input = quoteSchema.safeParse(await req.json().catch(() => null));
    if (!input.success) throw new HttpError(400, input.error.issues[0]?.message ?? "Please try again.");
    const quote = await getQuote(await currentCartOwner(), input.data);
    return Response.json(quote, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    return errorResponse(err);
  }
}
