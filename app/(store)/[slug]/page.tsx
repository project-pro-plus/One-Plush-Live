import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { Breadcrumbs } from "@/components/catalog/breadcrumbs";
import { ContactForm } from "@/components/content/contact-form";
import { contentPageSlugs, getContentPage } from "@/lib/content/pages";
import { getStoreContent } from "@/lib/content/site";
import { JsonLd } from "@/lib/seo/json-ld";

/** Information pages: About, Delivery, Returns, FAQ, Privacy … (Admin → Content → Pages). */
export async function generateStaticParams() {
  return (await contentPageSlugs()).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/[slug]">): Promise<Metadata> {
  const page = await getContentPage((await params).slug);
  if (!page) return { title: "Page not found", robots: { index: false } };
  return {
    title: page.title,
    description: page.description,
    alternates: { canonical: `/${page.slug}` },
    robots: page.noindex ? { index: false } : undefined,
    openGraph: { title: page.title, description: page.description, url: `/${page.slug}` },
  };
}

export default function ContentPage({ params }: PageProps<"/[slug]">) {
  return (
    <Suspense fallback={<div className="container-lux min-h-[70vh]" aria-busy="true" />}>
      <ContentPageBody params={params} />
    </Suspense>
  );
}

async function ContentPageBody({ params }: Pick<PageProps<"/[slug]">, "params">) {
  const page = await getContentPage((await params).slug);
  if (!page) notFound();
  const { settings } = await getStoreContent();
  const contact = page.slug === "contact";
  return (
    <div className="container-lux pt-6 pb-24">
      <Breadcrumbs items={[{ name: page.title, href: `/${page.slug}` }]} />
      <div className={contact ? "mt-10 grid gap-14 lg:grid-cols-[1fr_24rem]" : "mx-auto mt-10 max-w-3xl"}>
        <article>
          <h1 className="font-serif text-[clamp(2.25rem,5vw,3.5rem)] leading-[1.05] font-light">{page.title}</h1>
          <div className="prose-lux mt-8" dangerouslySetInnerHTML={{ __html: page.body }} />
          {page.faqs.length > 0 && (
            <>
              <div className="mt-10 divide-y divide-line border-y border-line">
                {page.faqs.map((f) => (
                  <details key={f.q} className="group py-5">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-6 font-serif text-xl font-light">
                      {f.q}
                      <span
                        aria-hidden="true"
                        className="text-2xl leading-none text-taupe transition-transform group-open:rotate-45"
                      >
                        +
                      </span>
                    </summary>
                    <p className="mt-3 text-sm leading-relaxed whitespace-pre-line text-taupe-strong">{f.a}</p>
                  </details>
                ))}
              </div>
              <JsonLd
                data={{
                  "@context": "https://schema.org",
                  "@type": "FAQPage",
                  mainEntity: page.faqs.map((f) => ({
                    "@type": "Question",
                    name: f.q,
                    acceptedAnswer: { "@type": "Answer", text: f.a },
                  })),
                }}
              />
            </>
          )}
          {contact && (
            <div className="mt-12">
              <h2 className="mb-6 font-serif text-2xl font-light">Send us a message</h2>
              <ContactForm />
            </div>
          )}
        </article>
        {contact && (
          <aside className="h-fit space-y-6 border border-line bg-white p-7 text-sm">
            <p className="eyebrow">Talk to us</p>
            <ul className="space-y-4">
              <li>
                <a href={`tel:${settings.phone.e164}`} className="inline-flex items-center gap-3 hover:underline">
                  <Phone className="size-4 stroke-[1.4]" aria-hidden="true" /> {settings.phone.display}
                </a>
              </li>
              <li>
                <a
                  href={`https://wa.me/${settings.phone.whatsapp}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-3 hover:underline"
                >
                  <MessageCircle className="size-4 stroke-[1.4]" aria-hidden="true" /> WhatsApp us
                </a>
              </li>
              <li>
                <a href={`mailto:${settings.email}`} className="inline-flex items-center gap-3 hover:underline">
                  <Mail className="size-4 stroke-[1.4]" aria-hidden="true" /> {settings.email}
                </a>
              </li>
              <li>
                <a
                  href={settings.location.mapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-start gap-3 hover:underline"
                >
                  <MapPin className="mt-0.5 size-4 shrink-0 stroke-[1.4]" aria-hidden="true" />
                  <span>
                    {settings.location.address ?? "Find us on Google Maps"}
                    <span className="sr-only"> (opens Google Maps)</span>
                  </span>
                </a>
              </li>
            </ul>
            <p className="border-t border-line pt-5 text-xs leading-relaxed text-taupe-strong">
              {settings.location.hours}
            </p>
          </aside>
        )}
      </div>
    </div>
  );
}
