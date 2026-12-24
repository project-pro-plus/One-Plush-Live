"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

/** Branded error boundary — never shows stack traces to customers. */
export default function Error({ reset, error }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex min-h-[70dvh] flex-col items-center justify-center bg-cream px-6 text-center">
      <p className="eyebrow text-taupe-strong">Something went wrong</p>
      <h1 className="display mt-4 text-[clamp(2.25rem,5vw,4rem)] leading-none">
        A small <em>pause</em> in the ritual.
      </h1>
      <p className="mt-6 max-w-md text-[0.95rem] leading-relaxed text-taupe-strong">
        We couldn’t load this page just now. Please try again — if it keeps happening, our concierge is on WhatsApp.
      </p>
      {error.digest && <p className="mt-3 text-xs text-taupe">Reference: {error.digest}</p>}
      <div className="mt-10 flex flex-col gap-3 sm:flex-row">
        <Button onClick={reset}>Try again</Button>
        <Button asChild variant="outline">
          <Link href="/">Return home</Link>
        </Button>
      </div>
    </main>
  );
}
