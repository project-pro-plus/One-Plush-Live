"use client";

import { useEffect, useState, type ReactNode } from "react";
import { markPrintedAction } from "@/lib/actions/admin/orders";
import type { PrintKind, PrintWidth } from "@/lib/admin/print";

const WIDTHS: { id: PrintWidth; label: string }[] = [
  { id: "80mm", label: "80 mm" },
  { id: "100mm", label: "100 mm" },
  { id: "a4", label: "A4" },
];

/**
 * Opens the browser's print dialog once the page (and its barcodes) are drawn. When
 * the dialog closes the orders are marked printed, so "Print all unprinted" skips
 * them next time; printing again is allowed and logged as a reprint.
 */
export function PrintJob({
  ids,
  kind,
  width,
  widthHref,
  children,
}: {
  ids: string[];
  kind: PrintKind;
  width: PrintWidth;
  /** Same page in another paper width. */
  widthHref: Record<PrintWidth, string>;
  children: ReactNode;
}) {
  const [status, setStatus] = useState<string | null>(null);
  useEffect(() => {
    if (!ids.length) return;
    let busy = false;
    const onAfter = async () => {
      if (busy) return;
      busy = true;
      setStatus("Saving…");
      const r = await markPrintedAction({ ids, width, kind }).catch(() => null);
      setStatus(
        r?.ok
          ? `${r.data?.count ?? ids.length} marked as printed.`
          : "Couldn’t record the print — it will still show as not printed.",
      );
      busy = false;
    };
    window.addEventListener("afterprint", onAfter);
    const t = window.setTimeout(() => window.print(), 600);
    return () => {
      window.removeEventListener("afterprint", onAfter);
      window.clearTimeout(t);
    };
  }, [ids, kind, width]);

  const what = kind === "invoice" ? "invoice" : kind === "packing" ? "packing slip" : "label";
  return (
    <>
      <div className="no-print sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b border-line bg-white px-5 py-3 text-sm">
        <strong className="font-medium">
          {ids.length} {what}
          {ids.length === 1 ? "" : "s"}
        </strong>
        <span className="text-taupe-strong">Paper:</span>
        {WIDTHS.map((w) => (
          <a
            key={w.id}
            href={widthHref[w.id]}
            aria-current={w.id === width ? "true" : undefined}
            className="border border-line px-2.5 py-1 aria-[current=true]:border-ink aria-[current=true]:bg-ink aria-[current=true]:text-cream"
          >
            {w.label}
          </a>
        ))}
        <button
          type="button"
          onClick={() => window.print()}
          disabled={!ids.length}
          className="ml-auto h-9 bg-ink px-4 text-xs font-medium tracking-[0.12em] text-cream uppercase disabled:opacity-50"
        >
          Print
        </button>
        <span role="status" className="w-full text-xs text-taupe-strong sm:w-auto">
          {status ?? "Choose your thermal printer in the print window. Set margins to “None”."}
        </span>
      </div>
      {children}
    </>
  );
}
