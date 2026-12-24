import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PrintPage } from "@/app/admin/print/print-page";
import type { PrintKind } from "@/lib/admin/print";

export const metadata = { title: "Print" };

const KINDS: Record<string, PrintKind> = { invoices: "invoice", "packing-slips": "packing", labels: "label" };

/** /admin/print/invoices?ids=a,b · /admin/print/invoices?unprinted=1&status=paid · packing-slips · labels */
export default function BulkPrintPage(props: PageProps<"/admin/print/[kind]">) {
  return (
    <Suspense fallback={null}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: PageProps<"/admin/print/[kind]">) {
  const [{ kind }, sp] = await Promise.all([params, searchParams]);
  const k = KINDS[kind];
  if (!k) notFound();
  const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
  const ids = str(sp.ids).split(",").filter(Boolean).slice(0, 200);
  const unprinted = str(sp.unprinted) === "1";
  const status = str(sp.status);
  const q = new URLSearchParams();
  if (ids.length) q.set("ids", ids.join(","));
  if (unprinted) q.set("unprinted", "1");
  if (status) q.set("status", status);
  return (
    <PrintPage
      kind={k}
      ids={ids}
      unprinted={unprinted}
      status={status}
      width={str(sp.width)}
      path={`/admin/print/${kind}?${q}`}
    />
  );
}
