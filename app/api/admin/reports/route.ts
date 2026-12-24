import { connection, type NextRequest } from "next/server";
import writeExcelFile from "write-excel-file/node";
import { csvResponse, toCsv } from "@/lib/admin/csv";
import { periodOf, REPORTS, type ReportKey } from "@/lib/admin/reports";
import { requireStaff } from "@/lib/auth/guards";
import { connectDb } from "@/lib/db/connect";
import { audit } from "@/lib/security/events";
import { errorResponse, HttpError } from "@/lib/security/http";
import { requestInfo } from "@/lib/security/request";

/** Any report as CSV or Excel (?format=xlsx). Money columns are in rupees. */
export async function GET(req: NextRequest) {
  await connection(); // per request only: never run at build time
  try {
    const actor = await requireStaff("reports:view");
    const sp = req.nextUrl.searchParams;
    const key = sp.get("r") ?? "";
    if (!Object.hasOwn(REPORTS, key)) throw new HttpError(404, "Not found");
    await connectDb();
    const p = periodOf(sp.get("from") ?? "", sp.get("to") ?? "");
    const t = await REPORTS[key as ReportKey](p);
    const xlsx = sp.get("format") === "xlsx";
    await audit(actor, "report.export", await requestInfo(), {
      type: "report",
      label: `${t.title} (${xlsx ? "Excel" : "CSV"})`,
    });
    const day = (d: Date) => new Date(+d + 330 * 60_000).toISOString().slice(0, 10);
    const name = `${key}-${day(p.from)}-to-${day(new Date(+p.to - 1))}`;
    if (xlsx) {
      const sheet = [
        t.head.map((h) => ({ value: h, fontWeight: "bold" as const })),
        ...t.rows.map((r) =>
          r.map((v, i) =>
            typeof v === "number"
              ? t.money.includes(i)
                ? { value: v / 100, type: Number, format: "#,##0.00" }
                : { value: v, type: Number }
              : { value: String(v), type: String },
          ),
        ),
      ];
      const buf = await writeExcelFile(sheet, {
        columns: t.head.map((_, i) => ({ width: i === 0 ? 40 : 16 })),
      }).toBuffer();
      return new Response(new Uint8Array(buf), {
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${name}.xlsx"`,
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    const rows = t.rows.map((r) =>
      r.map((v, i) => (t.money.includes(i) && typeof v === "number" ? (v / 100).toFixed(2) : v)),
    );
    return csvResponse(`${name}.csv`, toCsv(t.head, rows));
  } catch (err) {
    return errorResponse(err);
  }
}
