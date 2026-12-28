import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { FacebookIcon, InstagramIcon, TikTokIcon, WhatsAppIcon } from "@/components/brand/icons";
import { CopyrightYear } from "@/components/layout/copyright-year";
import { CookieSettingsLink } from "@/components/consent/cookie-banner";
import { FooterNewsletter } from "@/components/layout/footer-newsletter";
import type { FooterColumn } from "@/lib/nav";
import type { SiteSettings } from "@/lib/config/site";

const paymentMethods = ["Visa", "Mastercard", "Amex", "eZ Cash", "Genie", "Cash on Delivery"];

export function SiteFooter({ settings, columns }: { settings: SiteSettings; columns: FooterColumn[] }) {
  const { phone, email, location, social, heritage } = settings;
  const whatsapp = `https://wa.me/${phone.whatsapp}`;
  const socials = [
    { href: social.instagram, label: "Instagram", Icon: InstagramIcon },
    { href: social.facebook, label: "Facebook", Icon: FacebookIcon },
    { href: social.tiktok, label: "TikTok", Icon: TikTokIcon },
  ].filter((s): s is { href: string; label: string; Icon: typeof InstagramIcon } => !!s.href);

  return (
    <footer className="border-t border-footer-line bg-footer text-footer-foreground">
      <FooterNewsletter />

      <div className="container-lux grid gap-12 py-16 md:grid-cols-12 lg:py-20">
        {/* Brand column */}
        <div className="md:col-span-12 lg:col-span-3">
          <Link href="/" aria-label="ONE PLUSH — home" className="inline-block">
            <Logo tone="dark" className="h-14" />
          </Link>
          <p className="mt-6 max-w-sm text-sm leading-relaxed text-footer-muted">
            Authentic skincare, makeup and fragrance from the world’s most-loved beauty houses — chosen by hand and
            delivered across Sri Lanka.
          </p>
          <div className="mt-6 flex items-center gap-1">
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="WhatsApp (opens in a new tab)"
              className="-ml-2.5 grid size-11 place-items-center transition-opacity hover:opacity-70"
            >
              <WhatsAppIcon className="size-[18px]" />
            </a>
            <a
              href={`mailto:${email}`}
              aria-label={`Email ${email}`}
              className="grid size-11 place-items-center transition-opacity hover:opacity-70"
            >
              <Mail className="size-[18px] stroke-[1.4]" />
            </a>
            {socials.map(({ href, label, Icon }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${label} (opens in a new tab)`}
                className="grid size-11 place-items-center transition-opacity hover:opacity-70"
              >
                <Icon className="size-[18px]" />
              </a>
            ))}
          </div>
        </div>

        {/* Link columns */}
        {columns.map((col, i) => (
          <nav key={col.key} aria-label={col.title} className="md:col-span-4 lg:col-span-2">
            <p className="eyebrow mb-5">{col.title}</p>
            <ul className="space-y-1">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="link-lux inline-flex min-h-9 items-center text-sm text-footer-muted hover:text-footer-foreground"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
              {/* Reopens the cookie choices; sits under "Cookie policy" (or the last column without it). */}
              {(col.links.some((l) => l.href === "/cookies") ||
                (i === columns.length - 1 && !columns.some((c) => c.links.some((l) => l.href === "/cookies")))) && (
                <li>
                  <CookieSettingsLink className="link-lux inline-flex min-h-9 items-center text-left text-sm text-footer-muted hover:text-footer-foreground" />
                </li>
              )}
            </ul>
          </nav>
        ))}

        {/* Contact */}
        <div className="md:col-span-12 lg:col-span-3">
          <p className="eyebrow mb-5">Contact</p>
          <ul className="space-y-3 text-sm text-footer-muted">
            <li>
              <a
                href={`tel:${phone.e164}`}
                className="link-lux inline-flex items-center gap-2.5 hover:text-footer-foreground"
              >
                <Phone className="size-3.5 stroke-[1.5]" aria-hidden="true" /> {phone.display}
              </a>
            </li>
            <li>
              <a
                href={whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="link-lux inline-flex items-center gap-2.5 hover:text-footer-foreground"
              >
                <WhatsAppIcon className="size-3.5" /> WhatsApp us
              </a>
            </li>
            <li>
              <a
                href={`mailto:${email}`}
                className="link-lux inline-flex items-center gap-2.5 whitespace-nowrap hover:text-footer-foreground"
              >
                <Mail className="size-3.5 shrink-0 stroke-[1.5]" aria-hidden="true" /> {email}
              </a>
            </li>
            <li>
              <a
                href={location.mapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="link-lux inline-flex items-start gap-2.5 hover:text-footer-foreground"
              >
                <MapPin className="mt-0.5 size-3.5 shrink-0 stroke-[1.5]" aria-hidden="true" />
                <span>{location.address ?? "Find us on Google Maps"}</span>
              </a>
            </li>
            <li className="pt-1 text-xs leading-relaxed">{location.hours}</li>
          </ul>
        </div>
      </div>

      {/* Payment + courier */}
      <div className="border-t border-footer-line">
        <div className="container-lux flex flex-col gap-5 py-6 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="eyebrow mr-2 text-footer-muted">Secure payments by PayHere</span>
            <ul className="flex flex-wrap gap-1.5" aria-label="Accepted payment methods">
              {paymentMethods.map((m) => (
                <li
                  key={m}
                  className="border border-footer-line px-2.5 py-1 text-[0.65rem] font-medium tracking-[0.08em]"
                >
                  {m}
                </li>
              ))}
            </ul>
          </div>
          <p className="eyebrow text-footer-muted">
            Island-wide delivery with <span className="text-footer-foreground">Pronto Lanka</span>
          </p>
        </div>
      </div>

      {/* Heritage + legal — the Srina Palace line appears ONLY here and on /about */}
      <div className="border-t border-footer-line">
        <div className="container-lux flex flex-col items-center gap-3 pt-8 pb-24 text-center md:flex-row md:justify-between md:pb-8 md:text-left">
          <p className="font-serif text-lg font-light italic">ONE PLUSH — {heritage.short}</p>
          <p className="text-xs text-footer-muted">
            © <CopyrightYear /> ONE PLUSH · {settings.domain} · All rights reserved
          </p>
        </div>
      </div>
    </footer>
  );
}
