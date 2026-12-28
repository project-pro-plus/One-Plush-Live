import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ButtonLink, PageHeader, PageLoading, Panel } from "@/components/admin/ui";
import { openPage } from "@/lib/admin/load";
import { getContentPage } from "@/lib/content/pages";

export const metadata = { title: "Page" };

export default function PageViewPage(props: PageProps<"/admin/content/pages/[slug]">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <PageViewPageContent {...props} />
    </Suspense>
  );
}

/** Read only: shows the same text as the store. */
async function PageViewPageContent({ params }: PageProps<"/admin/content/pages/[slug]">) {
  await openPage("content:edit");
  const p = await getContentPage((await params).slug);
  if (!p) notFound();
  return (
    <>
      <PageHeader
        title={p.title}
        back={{ href: "/admin/content/pages", label: "Pages" }}
        actions={<ButtonLink href={`/${p.slug}`}>View on store</ButtonLink>}
      />
      <div className="max-w-3xl space-y-6">
        <Panel title="Text">
          <div className="prose-lux" dangerouslySetInnerHTML={{ __html: p.body }} />
        </Panel>
        {p.faqs.length > 0 && (
          <Panel title={`Questions & answers (${p.faqs.length})`}>
            <dl className="space-y-5 text-sm">
              {p.faqs.map((f) => (
                <div key={f.q}>
                  <dt className="font-medium">{f.q}</dt>
                  <dd className="mt-1 whitespace-pre-line text-taupe-strong">{f.a}</dd>
                </div>
              ))}
            </dl>
          </Panel>
        )}
      </div>
    </>
  );
}
