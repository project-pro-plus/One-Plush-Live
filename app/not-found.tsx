import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Page not found" };

/** Branded 404. Rendered outside the store layout so it is light and fast. */
export default function NotFound() {
  return (
    <main className="grain flex min-h-dvh flex-col items-center justify-center bg-[radial-gradient(120%_90%_at_50%_0%,#f6ece2_0%,#faf7f2_60%)] px-6 text-center">
      <Link href="/" aria-label="ONE PLUSH — home">
        <Logo tone="dark" eager className="h-14" />
      </Link>
      <p className="eyebrow mt-16 text-taupe-strong">Error 404</p>
      <h1 className="display mt-4 text-[clamp(2.5rem,6vw,4.5rem)] leading-none">
        This page has <em>wandered</em> off.
      </h1>
      <p className="mt-6 max-w-md text-[0.95rem] leading-relaxed text-taupe-strong">
        The page you were looking for has moved, sold out, or never existed. Let us take you somewhere lovely instead.
      </p>
      <div className="mt-10 flex flex-col gap-3 sm:flex-row">
        <Button asChild>
          <Link href="/">Return home</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/best-sellers">Shop best sellers</Link>
        </Button>
      </div>
    </main>
  );
}
