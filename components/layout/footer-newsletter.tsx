"use client";

import { usePathname } from "next/navigation";
import { NewsletterForm } from "@/components/store/newsletter-form";

/** Compact newsletter band in the footer — hidden on the home page, which has its own full section. */
export function FooterNewsletter() {
  if (usePathname() === "/") return null;
  return (
    <div className="border-b border-footer-line">
      <div className="container-lux grid gap-6 py-12 md:grid-cols-2 md:items-center">
        <div>
          <p className="eyebrow text-footer-muted">The One Plush Circle</p>
          <p className="mt-2 font-serif text-3xl font-light">First to know, first to try.</p>
        </div>
        <NewsletterForm id="footer-newsletter" />
      </div>
    </div>
  );
}
