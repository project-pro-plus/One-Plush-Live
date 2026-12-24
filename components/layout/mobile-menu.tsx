"use client";

import Link from "next/link";
import { ChevronRight, Heart, MessageCircle, Package, User } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Logo } from "@/components/brand/logo";
import { openOverlay, useOverlay } from "@/lib/store/ui";
import type { NavItem } from "@/lib/nav";

/** Full-screen mobile / tablet menu with accordion sub-categories. */
export function MobileMenu({ items, whatsappHref }: { items: NavItem[]; whatsappHref: string }) {
  const open = useOverlay() === "menu";
  const close = () => openOverlay(null);

  return (
    <Sheet open={open} onOpenChange={(o) => openOverlay(o ? "menu" : null)}>
      <SheetContent side="left" className="w-full gap-0 overflow-y-auto border-none bg-cream p-0 sm:max-w-md">
        <div className="sticky top-0 z-10 flex h-[var(--header-h)] shrink-0 items-center border-b border-line bg-cream px-5">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SheetDescription className="sr-only">Browse ONE PLUSH categories and brands</SheetDescription>
          <Link href="/" onClick={close} aria-label="ONE PLUSH home">
            <Logo tone="dark" className="h-9" />
          </Link>
        </div>

        <nav aria-label="Mobile" className="px-5 py-2">
          <Accordion type="single" collapsible>
            {items.map((item) =>
              item.columns?.length ? (
                <AccordionItem key={item.label} value={item.label} className="border-line">
                  <AccordionTrigger className="py-4 font-serif text-2xl font-light tracking-normal hover:no-underline">
                    {item.label}
                  </AccordionTrigger>
                  <AccordionContent className="pb-5">
                    {item.columns.map((col, i) => (
                      <div key={i} className="mb-4 last:mb-0">
                        {col.title.trim() && <p className="eyebrow mb-2 text-taupe-strong">{col.title}</p>}
                        <ul className="grid grid-cols-1 gap-0.5">
                          {col.links.map((l) => (
                            <li key={l.href}>
                              <Link href={l.href} onClick={close} className="flex min-h-11 items-center text-[0.95rem]">
                                {l.label}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                    <Link
                      href={item.href}
                      onClick={close}
                      className="mt-2 inline-flex min-h-11 items-center gap-1 text-[0.7rem] font-medium tracking-[0.16em] uppercase"
                    >
                      Shop all {item.label} <ChevronRight className="size-3.5" />
                    </Link>
                  </AccordionContent>
                </AccordionItem>
              ) : (
                <div key={item.label} className="border-b border-line">
                  <Link
                    href={item.href}
                    onClick={close}
                    className={
                      "flex min-h-16 items-center font-serif text-2xl font-light " +
                      (item.highlight ? "text-brand-accent-text italic" : "")
                    }
                  >
                    {item.label}
                  </Link>
                </div>
              ),
            )}
          </Accordion>
        </nav>

        <div className="mt-auto grid grid-cols-2 gap-px border-t border-line bg-line">
          {[
            { href: "/account", label: "Account", Icon: User },
            { href: "/wishlist", label: "Wishlist", Icon: Heart },
            { href: "/track", label: "Track order", Icon: Package },
            { href: whatsappHref, label: "WhatsApp", Icon: MessageCircle },
          ].map(({ href, label, Icon }) => (
            <Link
              key={label}
              href={href}
              onClick={close}
              className="flex min-h-16 items-center gap-3 bg-cream px-5 text-[0.7rem] font-medium tracking-[0.16em] uppercase"
            >
              <Icon className="size-4 stroke-[1.4]" aria-hidden="true" />
              {label}
            </Link>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}
