import { BrandLogo } from "@/components/store/brand-logo";
import type { MediaAsset } from "@/lib/media/url";
import Link from "next/link";
import { ArrowRight, Clock3, Lock, MessageCircle, PackageCheck, ShieldCheck, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/motion/reveal";
import { ProductArt } from "@/components/store/product-art";
import { SectionHeading } from "@/components/home/section-heading";
import { NewsletterForm } from "@/components/store/newsletter-form";
type BrandLink = { slug: string; name: string; origin: string | null; logo: MediaAsset | null };

/* ─────────────── The Ritual Edit (editorial, Admin → CMS) ─────────────── */
export function RitualEdit() {
  const steps = [
    { n: "01", title: "Cleanse", body: "A milky, low-foam cleanser that leaves the barrier calm — never tight." },
    { n: "02", title: "Treat", body: "Niacinamide and peptides, pressed in while skin is still damp." },
    {
      n: "03",
      title: "Protect",
      body: "A weightless SPF 50 made for Colombo humidity. Every morning, without exception.",
    },
  ];
  return (
    <section aria-labelledby="ritual-edit" className="bg-sand/60">
      <div className="container-lux grid gap-12 py-20 sm:py-28 lg:grid-cols-2 lg:gap-20">
        <Reveal className="grain relative aspect-[4/5] overflow-hidden bg-[radial-gradient(120%_90%_at_30%_20%,#f6ece2_0%,#ead9c8_50%,#d9c3ab_100%)] lg:aspect-auto">
          <div className="absolute inset-0 flex items-end justify-center gap-0 px-[8%] pb-[12%]" aria-hidden="true">
            <ProductArt
              art={{ shape: "pump", tint: "#efe3d6", cap: "#c9a96e", bg: "transparent" }}
              bare
              className="h-[62%] w-auto drop-shadow-[0_24px_30px_rgb(26_23_21/0.18)]"
            />
            <ProductArt
              art={{ shape: "dropper", tint: "#e2b9a5", cap: "#efe6dc", bg: "transparent" }}
              bare
              className="-ml-[8%] h-[78%] w-auto drop-shadow-[0_24px_30px_rgb(26_23_21/0.2)]"
            />
            <ProductArt
              art={{ shape: "tube", tint: "#f4ead9", cap: "#c9a96e", bg: "transparent" }}
              bare
              className="-ml-[8%] h-[56%] w-auto drop-shadow-[0_24px_30px_rgb(26_23_21/0.18)]"
            />
          </div>
          <p className="eyebrow absolute top-6 left-6 text-taupe-strong">Morning ritual · 3 steps</p>
        </Reveal>
        <div className="flex flex-col justify-center">
          <SectionHeading
            id="ritual-edit"
            eyebrow="The Ritual Edit"
            title={
              <>
                Slow mornings, <em>soft</em> skin.
              </>
            }
            intro="Our edit of the three-step routine our clients return to — simple enough for every day, considered enough to feel like a ritual."
            className="mb-10 sm:mb-12"
          />
          <ol className="divide-y divide-line border-y border-line">
            {steps.map((s, i) => (
              <Reveal as="li" key={s.n} delay={i * 0.08} className="flex gap-6 py-6">
                <span className="font-serif text-lg text-brand-accent-text italic">{s.n}</span>
                <div>
                  <p className="font-serif text-2xl font-light">{s.title}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-taupe-strong">{s.body}</p>
                </div>
              </Reveal>
            ))}
          </ol>
          <div className="mt-10">
            <Button asChild variant="outline">
              <Link href="/journal/the-ritual-edit">Read the edit</Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ─────────────── How we deliver: Ready to Dispatch vs Pre-Order ─────────────── */
export function DeliveryModes({ readyDays, preOrderDays }: { readyDays: string; preOrderDays: number }) {
  const modes = [
    {
      Icon: PackageCheck,
      tag: "In stock locally",
      title: "Ready to Dispatch",
      eta: readyDays,
      body: "Already in stock in Sri Lanka and dispatched with Pronto Lanka — island-wide, with tracking from our door to yours.",
      href: "/c/all?availability=in-stock",
      cta: "Shop ready to dispatch",
      tone: "text-success",
    },
    {
      Icon: Clock3,
      tag: "Sourced for you",
      title: "Pre-Order",
      eta: `~${preOrderDays} working days`,
      body: "The newest launches and hardest-to-find formulas, imported to order directly from the brand and authenticated on arrival.",
      href: "/pre-order",
      cta: "How pre-orders work",
      tone: "text-preorder",
    },
  ];
  return (
    <section aria-labelledby="how-we-deliver" className="container-lux py-20 sm:py-28">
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
          <Reveal key={m.title} delay={i * 0.08} className="flex flex-col border border-line bg-ivory p-8 sm:p-10">
            <div className="flex items-center justify-between">
              <m.Icon className={`size-7 stroke-[1.1] ${m.tone}`} aria-hidden="true" />
              <span className={`eyebrow ${m.tone}`}>{m.tag}</span>
            </div>
            <h3 className="mt-10 text-4xl">{m.title}</h3>
            <p className="mt-2 font-serif text-xl text-brand-accent-text italic">{m.eta}</p>
            <p className="mt-5 max-w-md text-sm leading-relaxed text-taupe-strong">{m.body}</p>
            <Link
              href={m.href}
              className="group mt-8 inline-flex items-center gap-2 self-start text-[0.7rem] font-medium tracking-[0.16em] uppercase"
            >
              <span className="link-lux">{m.cta}</span>
              <ArrowRight
                className="size-3.5 transition-transform duration-500 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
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
