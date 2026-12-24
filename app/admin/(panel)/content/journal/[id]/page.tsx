import { Suspense } from "react";
import { PageLoading } from "@/components/admin/ui";
import { notFound } from "next/navigation";
import { trusted } from "mongoose";
import { PostForm } from "@/components/admin/content-forms";
import { PageHeader } from "@/components/admin/ui";
import { idParam, img, openPage, seoValue } from "@/lib/admin/load";
import { Post, Product } from "@/models";

export const metadata = { title: "Article" };

export default function PostEditPage(props: PageProps<"/admin/content/journal/[id]">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <PostEditPageContent {...props} />
    </Suspense>
  );
}

async function PostEditPageContent({ params }: PageProps<"/admin/content/journal/[id]">) {
  await openPage("content:edit");
  const id = idParam((await params).id);
  const p = id ? await Post.findById(id).lean() : null;
  if (id && !p) notFound();
  const products = p?.relatedProducts?.length
    ? await Product.find({ _id: trusted({ $in: p.relatedProducts }) })
        .select("slug")
        .lean()
    : [];
  return (
    <>
      <PageHeader title={p?.title ?? "New article"} back={{ href: "/admin/content/journal", label: "Journal" }} />
      <PostForm
        id={id}
        initial={{
          slug: p?.slug ?? "",
          title: p?.title ?? "",
          excerpt: p?.excerpt ?? "",
          cover: img(p?.cover),
          body: p?.body ?? "",
          tags: (p?.tags ?? []).join(", "),
          relatedProducts: (p?.relatedProducts ?? [])
            .map((r) => products.find((x) => String(x._id) === String(r))?.slug)
            .filter(Boolean)
            .join("\n"),
          status: p?.status ?? "draft",
          publishedAt: p?.publishedAt ? new Date(+p.publishedAt + 330 * 60_000).toISOString().slice(0, 10) : "",
          seo: seoValue(p?.seo),
        }}
      />
    </>
  );
}
