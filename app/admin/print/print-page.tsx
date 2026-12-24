import { InvoiceSheet, LabelSheet, PackingSheet, PrintStyles } from "@/components/print/documents";
import { PrintJob } from "@/components/print/print-job";
import { openPage } from "@/lib/admin/load";
import { loadPrintJob, printWidthSetting, type PrintKind, type PrintWidth } from "@/lib/admin/print";

const WIDTHS: PrintWidth[] = ["80mm", "100mm", "a4"];
const isId = (s: string) => /^[a-f0-9]{24}$/.test(s);

/** Shared by /admin/print/invoice/[orderId] and /admin/print/[kind]?ids=…|unprinted=1. */
export async function PrintPage({
  kind,
  ids,
  unprinted,
  status,
  width: asked,
  path,
}: {
  kind: PrintKind;
  ids: string[];
  unprinted: boolean;
  status: string;
  width: string;
  /** This page's address without the width, for the paper switcher. */
  path: string;
}) {
  await openPage("invoices:print");
  const width = (WIDTHS as string[]).includes(asked) ? (asked as PrintWidth) : await printWidthSetting();
  const { orders, store } = await loadPrintJob({ ids: ids.filter(isId), unprinted, status, kind });
  const sep = path.includes("?") ? "&" : "?";
  const widthHref = Object.fromEntries(WIDTHS.map((w) => [w, `${path}${sep}width=${w}`])) as Record<PrintWidth, string>;
  return (
    <main className="min-h-svh bg-sand/40 pb-10">
      <PrintStyles width={width} />
      <PrintJob ids={orders.map((o) => o.id)} kind={kind} width={width} widthHref={widthHref}>
        {orders.length ? (
          orders.map((o) =>
            kind === "invoice" ? (
              <InvoiceSheet key={o.id} o={o} store={store} width={width} />
            ) : kind === "packing" ? (
              <PackingSheet key={o.id} o={o} width={width} />
            ) : (
              <LabelSheet key={o.id} o={o} store={store} width={width} />
            ),
          )
        ) : (
          <p className="p-10 text-center text-sm text-taupe-strong">
            Nothing to print — every order is already printed.
          </p>
        )}
      </PrintJob>
    </main>
  );
}
