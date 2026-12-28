"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Heart, Menu, Search, ShoppingBag, User } from "lucide-react";
import { cn } from "cn";
import { Logo } from "@/components/brand/logo";
import { MegaMenu } from "@/components/layout/mega-menu";
import { useCart } from "@/lib/store/cart";
import { openOverlay } from "@/lib/store/ui";
import { useWishlist } from "@/lib/store/wishlist";
import type { NavItem } from "@/lib/nav";

/**
 * Sticky, translucent header.
 * On the home page it starts transparent over the dark hero (ivory logo/text)
 * and turns solid on scroll, hover, or when a mega menu opens.
 */
export function SiteHeader({ nav }: { nav: NavItem[] }) {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const [scrolled, setScrolled] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const wishlist = useWishlist();
  const { count } = useCart().view;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const onMegaChange = useCallback((o: boolean) => setMegaOpen(o), []);
  const transparent = isHome && !scrolled && !hovered && !megaOpen;

  const iconBtn = "relative grid size-11 place-items-center transition-opacity hover:opacity-70";

  return (
    <header
      data-transparent={transparent || undefined}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={cn(
        "sticky top-0 z-40 transition-[background-color,color,border-color,box-shadow] duration-500 ease-[var(--ease-lux)]",
        transparent
          ? "border-b border-transparent bg-transparent text-cream"
          : "border-b border-line bg-ivory/95 text-ink shadow-[0_1px_0_rgb(26_23_21/0.02)] backdrop-blur-xl backdrop-saturate-150",
      )}
    >
      <div className="container-lux relative flex h-[var(--header-h)] items-center justify-between">
        {/* Left: menu (mobile/tablet) + search */}
        <div className="flex flex-1 items-center gap-0.5">
          <button
            type="button"
            className={cn(iconBtn, "-ml-2.5 lg:hidden")}
            aria-label="Open menu"
            onClick={() => openOverlay("menu")}
          >
            <Menu className="size-5 stroke-[1.3]" />
          </button>
          {/* Phones: icon only (no room beside the logo). Larger screens: a rounded bar. */}
          <button
            type="button"
            className={cn(iconBtn, "md:hidden")}
            aria-label="Search the collection"
            onClick={() => openOverlay("search")}
          >
            <Search className="size-[19px] stroke-[1.3]" />
          </button>
          <button
            type="button"
            onClick={() => openOverlay("search")}
            className={cn(
              "hidden h-10 w-52 items-center gap-2.5 rounded-full border px-4 text-left text-[0.8125rem] whitespace-nowrap transition-colors duration-500 md:flex lg:w-64",
              transparent
                ? "border-cream/40 bg-cream/10 hover:border-cream"
                : "border-line bg-cream text-taupe-strong hover:border-ink",
            )}
          >
            <Search className="size-4 shrink-0 stroke-[1.4]" aria-hidden="true" />
            Search the collection
          </button>
        </div>

        {/* Centre: logo */}
        <Link href="/" aria-label="ONE PLUSH — home" className="shrink-0">
          <span className="relative block">
            <Logo
              tone="dark"
              eager
              className={cn("h-10 transition-opacity duration-500 sm:h-12", transparent && "opacity-0")}
            />
            <Logo
              tone="light"
              eager
              className={cn(
                "absolute inset-0 h-10 transition-opacity duration-500 sm:h-12",
                !transparent && "opacity-0",
              )}
            />
          </span>
        </Link>

        {/* Right: account, wishlist, bag */}
        <div className="flex flex-1 items-center justify-end gap-0.5">
          <Link href="/account" className={cn(iconBtn, "hidden sm:grid")} aria-label="Account and order tracking">
            <User className="size-[19px] stroke-[1.3]" />
          </Link>
          <Link href="/wishlist" className={iconBtn} aria-label={`Wishlist, ${wishlist.length} items`}>
            <Heart className="size-[19px] stroke-[1.3]" />
            {wishlist.length > 0 && <CountBadge n={wishlist.length} inverted={transparent} />}
          </Link>
          <button
            type="button"
            className={cn(iconBtn, "-mr-2.5")}
            aria-label={`Open bag, ${count} items`}
            onClick={() => openOverlay("bag")}
          >
            <ShoppingBag className="size-[19px] stroke-[1.3]" />
            {count > 0 && <CountBadge n={count} inverted={transparent} />}
          </button>
        </div>
      </div>

      {/* Desktop navigation row */}
      <div className="hidden border-t border-current/10 lg:block">
        <div className="container-lux">
          <MegaMenu items={nav} onDark={transparent} onOpenChange={onMegaChange} />
        </div>
      </div>
    </header>
  );
}

function CountBadge({ n, inverted }: { n: number; inverted: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "absolute top-1.5 right-1 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[0.6rem] leading-none font-semibold tabular-nums",
        inverted ? "bg-cream text-ink" : "bg-ink text-cream",
      )}
    >
      {n > 99 ? "99+" : n}
    </span>
  );
}
