import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "cn";
import { Reveal } from "@/components/motion/reveal";

/** Eyebrow + serif display heading (with one italic word) + optional "view all" link. */
export function SectionHeading({
  eyebrow,
  title,
  intro,
  link,
  align = "left",
  className,
  id,
}: {
  eyebrow: string;
  title: React.ReactNode;
  intro?: string;
  link?: { label: string; href: string };
  align?: "left" | "center";
  className?: string;
  id?: string;
}) {
  return (
    <Reveal
      className={cn(
        "mb-10 flex flex-col gap-6 sm:mb-14",
        align === "center" ? "items-center text-center" : "md:flex-row md:items-end md:justify-between",
        className,
      )}
    >
      <div className={cn("max-w-2xl", align === "center" && "mx-auto")}>
        <p className="eyebrow text-taupe-strong">{eyebrow}</p>
        <h2 id={id} className="display mt-4 text-[clamp(2rem,4.2vw,3.25rem)] leading-[1.05]">
          {title}
        </h2>
        {intro && <p className="mt-5 max-w-xl text-[0.95rem] leading-relaxed text-taupe-strong">{intro}</p>}
      </div>
      {link && (
        <Link
          href={link.href}
          className="group inline-flex shrink-0 items-center gap-2 text-[0.7rem] font-medium tracking-[0.16em] uppercase"
        >
          <span className="link-lux">{link.label}</span>
          <ArrowRight
            className="size-3.5 transition-transform duration-500 group-hover:translate-x-1"
            aria-hidden="true"
          />
        </Link>
      )}
    </Reveal>
  );
}
