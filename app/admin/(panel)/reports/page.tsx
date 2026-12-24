import { Suspense } from "react";
import Link from "next/link";
import { PrintButton } from "@/components/admin/print-button";
import {
  ButtonLink,
  Empty,
  FilterBar,
  FilterField,
  PageHeader,
  PageLoading,
  Stat,
  Table,
  control,
  one,
  td,
} from "@/components/admin/ui";
import { openPage } from "@/lib/admin/load";
import { periodOf, REPORTS, summary, type ReportKey } from "@/lib/admin/reports";
import { formatCents } from "@/lib/format";

export const metadata = { title: "Reports" };

const TABS: [ReportKey, string][] = [
  ["time", "Over time"],
  ["product", "Products & profit"],
  ["brand", "Brands"],
  ["category", "Categories"],
  ["payment", "Payment methods"],
  ["district", "Districts"],
  ["discounts", "Discounts"],
  ["tax", "Tax"],
  ["stock", "Stock value"],
];

export default function ReportsPage(props: PageProps<"/admin/reports">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Content {...props} />
    </Suspense>
  );
}

const day = (d: Date) => new Date(+d + 330 * 60_000).toISOString().slice(0, 10);

async function Content({ searchParams }: PageProps<"/admin/reports">) {
  await openPage("reports:view");
  const sp = await searchParams;
  const r = (TABS.find(([k]) => k === one(sp.r))?.[0] ?? "time") as ReportKey;
  const p = periodOf(one(sp.from), one(sp.to));
  const from = day(p.from);
  const to = day(new Date(+p.to - 1));
  const [s, t] = await Promise.all([summary(p), REPORTS[r](p)]);
  const q = (k: ReportKey) => `/admin/reports?r=${k}&from=${from}&to=${to}`;
  return (
    <>
      <PageHeader
        title="Reports"
        description={`Confirmed orders, ${from} to ${to} (Sri Lanka time).`}
        actions={
          <div className="flex gap-2">
            <ButtonLink href={`/api/admin/reports?r=${r}&from=${from}&to=${to}&format=xlsx`} variant="outline" download>
              Excel
            </ButtonLink>
            <ButtonLink href={`/api/admin/reports?r=${r}&from=${from}&to=${to}`} variant="outline" download>
              CSV
            </ButtonLink>
            <PrintButton />
          </div>
        }
      />
      <FilterBar>
        <input type="hidden" name="r" value={r} />
        <FilterField label="From">
          <input type="date" name="from" defaultValue={from} className={control} />
        </FilterField>
        <FilterField label="To">
          <input type="date" name="to" defaultValue={to} className={control} />
        </FilterField>
      </FilterBar>
      <div className="mb-6 grid gap-4 sm:grid-cols-3 xl:grid-cols-6">
        <Stat label="Revenue" value={formatCents(s.revenue)} />
        <Stat label="Orders" value={String(s.orders)} />
        <Stat label="Average order" value={formatCents(s.orders ? Math.round(s.revenue / s.orders) : 0)} />
        <Stat label="Units sold" value={String(s.units)} />
        <Stat label="Discounts" value={formatCents(s.discount)} />
        <Stat label="Delivery & fees" value={formatCents(s.delivery + s.cod + s.wrap)} />
      </div>
      <nav aria-label="Report" className="mb-6 flex gap-1 overflow-x-auto border-b border-line print:hidden">
        {TABS.map(([k, label]) => (
          <Link
            key={k}
            href={q(k)}
            aria-current={k === r ? "page" : undefined}
            className={`shrink-0 px-4 py-2.5 text-sm hover:bg-sand ${k === r ? "border-b-2 border-ink font-medium" : ""}`}
          >
            {label}
          </Link>
        ))}
      </nav>
      <h2 className="mb-3 font-serif text-2xl font-light">{t.title}</h2>
      {r === "product" && (
        <p className="mb-3 text-xs text-taupe-strong">
          Profit uses each product’s cost price as it is today. Blank where no cost price is set.
        </p>
      )}
      {r === "stock" && <p className="mb-3 text-xs text-taupe-strong">Right now, not for the dates above.</p>}
      {t.rows.length ? (
        <Table head={t.head}>
          {t.rows.map((row, i) => (
            <tr key={i}>
              {row.map((v, j) => (
                <td key={j} className={`${td} ${typeof v === "number" ? "tabular-nums" : ""}`}>
                  {t.money.includes(j) ? (typeof v === "number" ? formatCents(v) : "—") : v}
                </td>
              ))}
            </tr>
          ))}
        </Table>
      ) : (
        <Empty>No sales in this period.</Empty>
      )}
    </>
  );
}
