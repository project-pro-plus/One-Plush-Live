import { requireStaff } from "@/lib/auth/guards";
import { connectDb } from "@/lib/db/connect";
import { invoicePdf } from "@/lib/invoice/pdf";
import { audit } from "@/lib/security/events";
import { errorResponse } from "@/lib/security/http";
import { requestInfo } from "@/lib/security/request";

/** A4 PDF invoice for staff. */
export async function GET(_req: Request, ctx: RouteContext<"/api/admin/orders/[id]/invoice">) {
  try {
    const actor = await requireStaff("orders:view");
    const { id } = await ctx.params;
    if (!/^[a-f0-9]{24}$/.test(id)) return new Response("Not found", { status: 404 });
    await connectDb();
    const pdf = await invoicePdf(id);
    if (!pdf) return new Response("Not found", { status: 404 });
    await audit(actor, "invoice.pdf", await requestInfo(), { type: "order", id, label: pdf.name });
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
