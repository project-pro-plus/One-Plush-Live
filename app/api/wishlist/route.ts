import { type NextRequest } from "next/server";
import { readSession } from "@/lib/auth/session";
import { assertSameOrigin, errorResponse, HttpError } from "@/lib/security/http";
import { rateLimit } from "@/lib/security/rate-limit";
import { clientIp } from "@/lib/security/request";
import { wishlistOpSchema } from "@/lib/validation/checkout";
import { changeWishlist, getWishlist } from "@/lib/wishlist";

const PRIVATE = { headers: { "Cache-Control": "private, no-store" } };

/** Guests keep their wishlist in the browser; a signed-in customer's is stored with the account. */
export async function GET() {
  try {
    const s = await readSession("customer");
    return Response.json({ signedIn: !!s, slugs: s ? await getWishlist(s.user.id) : [] }, PRIVATE);
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req);
    if (!(await rateLimit("cart", clientIp(req.headers))).ok) throw new HttpError(429, "Please wait a minute.");
    const s = await readSession("customer");
    if (!s) throw new HttpError(401, "Please sign in.");
    const op = wishlistOpSchema.safeParse(await req.json().catch(() => null));
    if (!op.success) throw new HttpError(400, "Please try again.");
    return Response.json(
      { signedIn: true, slugs: await changeWishlist(s.user.id, op.data.op, op.data.slugs) },
      PRIVATE,
    );
  } catch (err) {
    return errorResponse(err);
  }
}
