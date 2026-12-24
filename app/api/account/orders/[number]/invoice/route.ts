import { requireCustomer } from "@/lib/auth/guards";
import { invoicePdf } from "@/lib/invoice/pdf";
import { getCustomerOrder } from "@/lib/orders/account";
import { CONFIRMED } from "@/lib/orders/status";
import { rateLimit } from "@/lib/security/rate-limit";
import { errorResponse, HttpError } from "@/lib/security/http";

/** A customer's own invoice, once the order is confirmed. */
export async function GET(_req: Request, ctx: RouteContext<"/api/account/orders/[number]/invoice">) {
  try {
    const s = await requireCustomer();
    if (!(await rateLimit("account", s.user.id)).ok) throw new HttpError(429, "Please try again later.");
    const order = await getCustomerOrder(s.user.id, (await ctx.params).number);
    if (!order || !CONFIRMED.includes(order.status)) throw new HttpError(404, "Not found");
    const pdf = await invoicePdf(order.id);
    if (!pdf) throw new HttpError(404, "Not found");
    return new Response(new Uint8Array(pdf.file), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${pdf.name}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    return errorResponse(err);
  }
}
