import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/catalog/breadcrumbs";
import { MediaImage } from "@/components/media/media-image";
import { getPosts } from "@/lib/content/pages";

export const metadata: Metadata = {
  title: "The Ritual Edit",
  description: "Routines, launches and how-tos from the ONE PLUSH team.",
  alternates: { canonical: "/journal" },
};

const date = (iso: string) =>
  new Intl.DateTimeFormat("en-LK", { dateStyle: "long", timeZone: "Asia/Colombo" }).format(new Date(iso));

export default async function JournalPage() {
  const posts = await getPosts();
  return (
    <div className="container-lux pt-6 pb-24">
      <Breadcrumbs items={[{ name: "Journal", href: "/journal" }]} />
      <header className="mt-10 max-w-2xl">
        <p className="eyebrow text-taupe-strong">Journal</p>
        <h1 className="mt-3 font-serif text-[clamp(2.25rem,5vw,3.75rem)] leading-[1.05] font-light">
          The <em className="text-brand-accent-text">Ritual</em> Edit
        </h1>
        <p className="mt-4 text-taupe-strong">
          Routines, launches and how-tos, written for skin that lives in our climate.
        </p>
      </header>
      {posts.length ? (
        <ul className="mt-14 grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((p, i) => (
            <li key={p.slug}>
              <Link href={`/journal/${p.slug}`} className="group block">
                <div className="relative aspect-[3/2] overflow-hidden bg-sand">
                  {p.cover && (
                    <MediaImage
                      asset={p.cover}
                      fill
                      lcp={i === 0}
                      sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw"
                      className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                    />
                  )}
                </div>
                <p className="mt-5 text-xs text-taupe-strong">{date(p.publishedAt)}</p>
                <h2 className="mt-2 font-serif text-2xl leading-snug font-light group-hover:underline">{p.title}</h2>
                {p.excerpt && <p className="mt-2 text-sm leading-relaxed text-taupe-strong">{p.excerpt}</p>}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-14 text-taupe-strong">Our first articles are on their way.</p>
      )}
    </div>
  );
}
