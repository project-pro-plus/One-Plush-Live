import { BrandLogo } from "@/components/store/brand-logo";
import type { MediaAsset } from "@/lib/media/url";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Clock3, Lock, MapPin, MessageCircle, PackageCheck, ShieldCheck, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/motion/reveal";
import { SectionHeading } from "@/components/home/section-heading";
import { NewsletterForm } from "@/components/store/newsletter-form";
type BrandLink = { slug: string; name: string; origin: string | null; logo: MediaAsset | null };

/* ─────────────── About us (short version of the About page) ─────────────── */
/** Photo inside the ONE PLUSH store (3:2). New photo = new file name, so browsers don't keep the old one. */
const ABOUT_IMAGE = "/images/about-store.webp";

export function AboutTeaser({ mapUrl, address, hours }: { mapUrl: string; address: string | null; hours: string }) {
  return (
    <section
      aria-labelledby="about-teaser"
      className="grain grain-light relative overflow-hidden bg-promo text-promo-foreground"
    >
      <div
        className="pointer-events-none absolute -bottom-1/2 -left-1/4 h-[200%] w-[70%] rounded-full bg-[radial-gradient(closest-side,rgb(201_169_110/0.18),transparent)]"
        aria-hidden="true"
      />
      <div className="container-lux relative grid items-center gap-10 py-16 sm:py-24 lg:grid-cols-2 lg:gap-16">
        <Reveal className="relative aspect-[3/2] w-full overflow-hidden">
          <Image
            src={ABOUT_IMAGE}
            alt="Inside the ONE PLUSH store"
            fill
            unoptimized
            sizes="(min-width: 1024px) 45vw, 100vw"
            className="object-cover"
          />
        </Reveal>
        <div className="min-w-0">
          <p className="eyebrow text-champagne">About ONE PLUSH</p>
          <h2
            id="about-teaser"
            className="display mt-4 text-[clamp(2rem,4.5vw,3.25rem)] leading-[1.08] [&_em]:text-champagne"
          >
            Authentic beauty, <em>chosen by hand</em> in Sri Lanka.
          </h2>
          <p className="mt-6 max-w-lg text-[0.95rem] leading-relaxed opacity-80">
            We bring the world’s most-loved skincare, makeup and fragrance houses home — imported directly from the
            brands, checked by our team and delivered across the island.
          </p>
          <ul className="mt-8 space-y-2.5 text-sm opacity-90">
            <li className="flex items-start gap-3">
              <MapPin className="mt-0.5 size-4 shrink-0 text-champagne" aria-hidden="true" />
              <span>{address || "Sri Lanka"}</span>
            </li>
            <li className="flex items-start gap-3">
              <Clock3 className="mt-0.5 size-4 shrink-0 text-champagne" aria-hidden="true" />
              <span>{hours}</span>
            </li>
          </ul>
          <div className="mt-10 flex flex-wrap gap-3">
            <Button asChild variant="light">
              <Link href="/about">About us</Link>
            </Button>
            <Button asChild variant="outline-light">
              <a href={mapUrl} target="_blank" rel="noopener noreferrer">
                Get directions<span className="sr-only"> (opens in a new tab)</span>
              </a>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ─────────────── How we deliver: Ready to Dispatch vs Pre-Order ─────────────── */
/** "1–3 working days" → [1, 3]; null when the admin text has no day range. */
function dayRange(text: string): [number, number] | null {
  const m = text.match(/(\d+)\s*(?:[–—-]|to)\s*(\d+)/);
  if (m) return [Number(m[1]), Number(m[2])];
  const one = text.match(/\d+/);
  return one ? [Number(one[0]), Number(one[0])] : null;
}

export function DeliveryModes({ readyDays, preOrderDays }: { readyDays: string; preOrderDays: number }) {
  const ready = dayRange(readyDays);
  // The bar runs from day 1 to the pre-order day (or the end of the ready range, if that's later).
  const total = Math.min(30, Math.max(preOrderDays, ready?.[1] ?? 1, 1));
  const modes = [
    {
      Icon: PackageCheck,
      tag: "In stock locally",
      title: "Ready to Dispatch",
      number: ready ? (ready[0] === ready[1] ? String(ready[0]) : `${ready[0]}–${ready[1]}`) : readyDays,
      before: null,
      after: ready ? "working days" : null,
      // Days 1 → the last ready day are filled.
      fill: (day: number) => (ready && day <= ready[1] ? "bg-success" : "bg-line"),
      note: "Already here and ready to send. Best when you need it soon.",
      href: "/ready-stock", // ready stock only, no pre-orders
      cta: "Shop ready stock",
      variant: "default" as const,
      tone: "text-success",
    },
    {
      Icon: Clock3,
      tag: "Sourced for you",
      title: "Pre-Order",
      number: String(preOrderDays),
      before: "about",
      after: "working days",
      // The wait, then arrival on the last day.
      fill: (day: number) => (day === preOrderDays ? "bg-preorder" : day < preOrderDays ? "bg-preorder/30" : "bg-line"),
      note: "We source it once you order. Best when you can wait a little.",
      href: "/pre-order",
      cta: "Shop pre-orders",
      variant: "outline" as const,
      tone: "text-preorder",
    },
  ];
  const days = Array.from({ length: total }, (_, i) => i + 1);
  return (
    <section aria-labelledby="how-we-deliver" className="container-lux py-14 sm:py-20">
      <SectionHeading
        id="how-we-deliver"
        align="center"
        eyebrow="How we deliver"
        title={
          <>
            Two ways to <em>receive</em> your ritual.
          </>
        }
      />
      <div className="grid gap-4 md:grid-cols-2 md:gap-6">
        {modes.map((m, i) => (
          <Reveal key={m.title} delay={i * 0.08} className="flex flex-col border border-line bg-ivory p-6 sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <h3 className="text-2xl sm:text-[1.7rem]">{m.title}</h3>
              <span className={`mt-1.5 flex shrink-0 items-center gap-1.5 text-xs ${m.tone}`}>
                <m.Icon className="size-3.5" aria-hidden="true" />
                {m.tag}
              </span>
            </div>

            <p className="mt-5 flex flex-wrap items-baseline gap-x-2.5">
              {m.before && <span className="font-serif text-xl text-brand-accent-text italic">{m.before}</span>}
              <span className="font-serif text-6xl leading-none font-light lining-nums sm:text-7xl">{m.number}</span>
              {m.after && <span className="font-serif text-xl text-brand-accent-text italic">{m.after}</span>}
            </p>

            <div className="mt-6" aria-hidden="true">
              <div className="flex gap-1">
                {days.map((d) => (
                  <span key={d} className={`h-1.5 flex-1 ${m.fill(d)}`} />
                ))}
              </div>
              <div className="mt-2 flex justify-between text-[0.68rem] text-taupe-strong">
                <span>Day 1</span>
                <span>Day {total}</span>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="max-w-xs text-sm leading-relaxed text-taupe-strong">{m.note}</p>
              <Button
                asChild
                size="sm"
                variant={m.variant}
                className="group shrink-0 self-start text-[0.8rem] font-semibold tracking-normal normal-case sm:self-auto"
              >
                <Link href={m.href}>
                  {m.cta}
                  <ArrowRight
                    className="size-3.5 transition-transform duration-500 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </Link>
              </Button>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

/* ─────────────── Authenticity / trust points ─────────────── */
export function TrustPoints({ whatsappHref, phoneDisplay }: { whatsappHref: string; phoneDisplay: string }) {
  const points = [
    {
      Icon: ShieldCheck,
      title: "100% genuine",
      body: "Authentic, sealed and checked before dispatch — backed by our authenticity promise.",
    },
    {
      Icon: Lock,
      title: "Secure payment",
      body: "Cards, eZ Cash, Genie and more through PayHere. We never see your card.",
    },
    { Icon: Truck, title: "Island-wide delivery", body: "All 25 districts with Pronto Lanka. Free over Rs. 15,000." },
    {
      Icon: MessageCircle,
      title: "Concierge on WhatsApp",
      body: `Shade matching and routine advice on ${phoneDisplay}.`,
      href: whatsappHref,
    },
  ];
  return (
    <section aria-labelledby="our-promise" className="border-y border-line bg-ivory">
      <div className="container-lux py-16 sm:py-20">
        <h2 id="our-promise" className="sr-only">
          Our promise
        </h2>
        <ul className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          {points.map((p, i) => (
            <Reveal as="li" key={p.title} delay={i * 0.06} className="flex gap-5 lg:flex-col lg:gap-4">
              <p.Icon className="size-7 shrink-0 stroke-[1.1] text-brand-accent-text" aria-hidden="true" />
              <div>
                <p className="font-serif text-2xl font-light">
                  {p.href ? (
                    <a href={p.href} target="_blank" rel="noopener noreferrer" className="link-lux">
                      {p.title}
                    </a>
                  ) : (
                    p.title
                  )}
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-taupe-strong">{p.body}</p>
              </div>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ─────────────── Shop by brand ─────────────── */
export function BrandGrid({ brands }: { brands: BrandLink[] }) {
  return (
    <section aria-labelledby="shop-by-brand" className="container-lux py-20 sm:py-28">
      <SectionHeading
        id="shop-by-brand"
        eyebrow="Shop by brand"
        title={
          <>
            Loved houses, <em>one</em> address.
          </>
        }
        link={{ label: "Brands A–Z", href: "/brands" }}
      />
      <ul className="grid grid-cols-2 border-t border-l border-line sm:grid-cols-3 lg:grid-cols-5">
        {brands.map((b) => (
          <li key={b.slug} className="border-r border-b border-line">
            <Link
              href={`/brands/${b.slug}`}
              className="group flex aspect-[4/3] flex-col items-center justify-center gap-2 px-4 text-center transition-colors duration-500 hover:bg-ivory"
            >
              <span className="flex h-16 max-w-full items-center justify-center">
                <BrandLogo name={b.name} logo={b.logo} />
              </span>
              <span className="eyebrow text-taupe-strong transition-colors group-hover:text-brand-accent-text">
                {b.origin}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ─────────────── Newsletter: The One Plush Circle ─────────────── */
export function NewsletterSection() {
  return (
    <section
      aria-labelledby="circle"
      className="grain bg-[radial-gradient(140%_120%_at_50%_0%,#f4ebe1_0%,#ede6dc_60%,#e5dbcd_100%)]"
    >
      <div className="container-lux py-20 text-center sm:py-28">
        <Reveal className="mx-auto max-w-xl">
          <p className="eyebrow text-taupe-strong">The One Plush Circle</p>
          <h2 id="circle" className="display mt-4 text-[clamp(2rem,4.2vw,3.25rem)] leading-[1.05]">
            Join the <em>Circle</em>.
          </h2>
          <p className="mx-auto mt-5 max-w-md text-[0.95rem] leading-relaxed text-taupe-strong">
            First access to new arrivals and pre-orders, private offers, and rituals from our team. We’ll confirm by
            email before you’re subscribed.
          </p>
          <div className="mx-auto mt-10 max-w-md text-left">
            <NewsletterForm id="home-newsletter" source="home" />
          </div>
        </Reveal>
      </div>
    </section>
  );
}
