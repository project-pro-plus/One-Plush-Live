"use client";

import { Printer } from "lucide-react";

export function PrintButton({ label = "Print / save as PDF" }: { label?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex h-10 items-center gap-2 border border-ink px-4 text-xs font-medium tracking-[0.12em] uppercase hover:bg-ink hover:text-cream print:hidden"
    >
      <Printer className="size-4" aria-hidden="true" /> {label}
    </button>
  );
}
