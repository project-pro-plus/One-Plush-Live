import { revalidateTag } from "next/cache";
import { after, type NextRequest } from "next/server";
import { refreshShelf } from "@/lib/orders/shelf";
import { handleNotification } from "@/lib/payments/notify";
import { errorResponse, HttpError } from "@/lib/security/http";
import { clientIp } from "@/lib/security/request";

/**
 * PayHere's server-to-server message. No session or CSRF check applies: the signature
 * made with the merchant secret is what proves it is genuine.
 */
export async function POST(req: NextRequest) {
  try {
    if (Number(req.headers.get("content-length") ?? 0) > 16_384) throw new HttpError(413, "Too large");
    const form = await req.formData().catch(() => null);
    if (!form) throw new HttpError(400, "Bad request");
    const raw: Record<string, string> = {};
    for (const [k, v] of form) if (typeof v === "string") raw[k] = v;
    const r = await handleNotification(raw, clientIp(req.headers));
    refreshShelf(r.touched, (tag) => revalidateTag(tag, "max"));
    if (r.followUp) after(r.followUp);
    return Response.json({ status: r.status }, { status: r.status === "invalid" ? 400 : 200 });
  } catch (err) {
    return errorResponse(err);
  }
}
