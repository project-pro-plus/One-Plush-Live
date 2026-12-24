import { Suspense } from "react";
import { PageLoading } from "@/components/admin/ui";
import { notFound } from "next/navigation";
import { PageForm } from "@/components/admin/content-forms";
import { PageHeader } from "@/components/admin/ui";
import { idParam, openPage, seoValue } from "@/lib/admin/load";
import { defaultPage } from "@/lib/content/default-pages";
import { Page } from "@/models";

export const metadata = { title: "Page" };

const PLACEHOLDER = "Content to be supplied by ONE PLUSH.";

export default function PageEditPage(props: PageProps<"/admin/content/pages/[id]">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <PageEditPageContent {...props} />
    </Suspense>
  );
}

async function PageEditPageContent({ params, searchParams }: PageProps<"/admin/content/pages/[id]">) {
  await openPage("content:edit");
  const id = idParam((await params).id);
  const p = id ? await Page.findById(id).lean() : null;
  if (id && !p) notFound();
  const wanted = String((await searchParams).slug ?? "");
  const slug = p?.slug ?? (defaultPage(wanted) ? wanted : "");
  if (!id && slug) {
    const existing = await Page.findOne({ slug }).select("_id").lean();
    if (existing) notFound();
  }
  const d = defaultPage(slug);
  // Pages seeded with the placeholder start from the built-in text instead.
  const useDefault = d && (!p || !p.body || p.body.includes(PLACEHOLDER));
  return (
    <>
      <PageHeader title={p?.title ?? d?.title ?? "New page"} back={{ href: "/admin/content/pages", label: "Pages" }} />
      <PageForm
        id={id}
        fixedSlug={!!d}
        initial={{
          slug,
          title: p?.title ?? d?.title ?? "",
          body: useDefault ? d.body : (p?.body ?? ""),
          faqs: p?.faqs?.length ? p.faqs.map((f) => ({ q: f.q ?? "", a: f.a ?? "" })) : (d?.faqs ?? []),
          status: p?.status ?? "draft",
          seo: p ? seoValue(p.seo) : { title: "", description: d?.description ?? "", noindex: false },
        }}
      />
    </>
  );
}
