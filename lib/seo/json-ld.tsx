import { getSiteSettings, type SiteSettings } from "@/lib/config/site";

/**
 * Structured data. Serialised with `<`, `>` and `&` escaped so text from the
 * catalogue can never close the <script> tag (no HTML injection).
 */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  const json = JSON.stringify(data).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}

export const absoluteUrl = (path: string) => new URL(path, getSiteSettings().url).toString();

export function breadcrumbLd(crumbs: { name: string; href: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      item: absoluteUrl(c.href),
    })),
  };
}

/**
 * Who we are, for search engines: the shop as an Organization and as a local
 * store (phone, map). Opening hours are left out: they are free text in Settings,
 * and search engines only accept a fixed format. Shown on the home page only.
 */
export function storeLd(s: SiteSettings) {
  const base = getSiteSettings().url;
  const sameAs = Object.values(s.social).filter(Boolean);
  const org = {
    "@type": "Organization",
    "@id": `${base}/#organization`,
    name: s.name,
    url: base,
    logo: absoluteUrl("/brand/oneplush-logo.png"),
    email: s.email,
    telephone: s.phone.e164,
    ...(sameAs.length ? { sameAs } : {}),
    contactPoint: {
      "@type": "ContactPoint",
      telephone: s.phone.e164,
      email: s.email,
      contactType: "customer service",
      areaServed: "LK",
      availableLanguage: ["en", "si"],
    },
  };
  const store = {
    "@type": "Store",
    "@id": `${base}/#store`,
    name: s.name,
    url: base,
    image: absoluteUrl("/opengraph-image.png"),
    telephone: s.phone.e164,
    email: s.email,
    currenciesAccepted: "LKR",
    hasMap: s.location.mapUrl,
    parentOrganization: { "@id": `${base}/#organization` },
    address: {
      "@type": "PostalAddress",
      ...(s.location.address ? { streetAddress: s.location.address } : {}),
      addressCountry: "LK",
    },
  };
  const site = {
    "@type": "WebSite",
    "@id": `${base}/#website`,
    name: s.name,
    url: base,
    publisher: { "@id": `${base}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: `${base}/search?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
  return { "@context": "https://schema.org", "@graph": [org, store, site] };
}
