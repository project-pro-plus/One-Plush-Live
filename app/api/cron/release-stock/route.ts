import { revalidateTag } from "next/cache";
import { after, type NextRequest } from "next/server";
import { safeEqual } from "@/lib/auth/crypto";
import { sendStatusEmail } from "@/lib/orders/emails";
import { refreshShelf } from "@/lib/orders/shelf";
import { releaseExpiredOrders } from "@/lib/orders/stock";
import { errorResponse, HttpError } from "@/lib/security/http";

/** Scheduled job (Authorization: Bearer CRON_SECRET): cancels unpaid orders past their hold and frees the stock. */
export async function GET(req: NextRequest) {
  try {
    const secret = process.env.CRON_SECRET;
    if (!secret || !safeEqual(req.headers.get("authorization") ?? "", `Bearer ${secret}`))
      throw new HttpError(401, "Not allowed");
    const { released, touched } = await releaseExpiredOrders();
    refreshShelf(touched, (tag) => revalidateTag(tag, "max"));
    after(() =>
      Promise.all(released.map((id) => sendStatusEmail(id, "cancelled", "Your payment didn’t arrive in time."))),
    );
    return Response.json({ released: released.length });
  } catch (err) {
    return errorResponse(err);
  }
}
