import Image from "next/image";
import { cn } from "cn";
import logoDark from "@/public/brand/oneplush-logo-dark.webp";
import logoLight from "@/public/brand/oneplush-logo-light.webp";

type Props = {
  /** `dark` = ink logo for light backgrounds, `light` = ivory logo for dark/hero backgrounds. */
  tone?: "dark" | "light";
  className?: string;
  /** The header logo sits above the fold on every page. */
  eager?: boolean;
};

/**
 * Brand wordmark. Pre-sized WebP (480px wide, ~10 KB) → served `unoptimized`
 * per Image Rules 12A.2 (logos never go through Vercel image optimisation).
 */
export function Logo({ tone = "dark", className, eager = false }: Props) {
  const src = tone === "dark" ? logoDark : logoLight;
  return (
    <Image
      src={src}
      alt="The ONE PLUSH Collection"
      unoptimized
      loading={eager ? "eager" : "lazy"}
      className={cn("h-auto w-auto select-none", className)}
      draggable={false}
    />
  );
}
