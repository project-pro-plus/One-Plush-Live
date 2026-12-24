import { Suspense } from "react";
import { PageLoading } from "@/components/admin/ui";
import Link from "next/link";
import { Badge, ButtonLink, PageHeader, Table, td, when } from "@/components/admin/ui";
import { openPage } from "@/lib/admin/load";
import { DEFAULT_PAGES } from "@/lib/content/default-pages";
import { Page } from "@/models";

export const metadata = { title: "Pages" };

export default function PagesPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <PagesPageContent />
    </Suspense>
  );
}

async function PagesPageContent() {
  await openPage("content:edit");
  const pages = await Page.find().sort({ slug: 1 }).lean();
  const rows = [
    ...DEFAULT_PAGES.map((d) => ({ d, p: pages.find((p) => p.slug === d.slug) })),
    ...pages.filter((p) => !DEFAULT_PAGES.some((d) => d.slug === p.slug)).map((p) => ({ d: null, p })),
  ];
  return (
    <>
      <PageHeader
        title="Pages"
        description="Each built-in page shows its starting text until you publish your own version. Please read every page (especially Privacy, Terms and Returns) before launch."
        actions={<ButtonLink href="/admin/content/pages/new">Add page</ButtonLink>}
      />
      <Table head={["Page", "Address", "Status", "Updated"]}>
        {rows.map(({ d, p }) => (
          <tr key={d?.slug ?? String(p!._id)}>
            <td className={td}>
              <Link
                href={p ? `/admin/content/pages/${p._id}` : `/admin/content/pages/new?slug=${d!.slug}`}
                className="font-medium hover:underline"
              >
                {p?.title ?? d!.title}
              </Link>
            </td>
            <td className={`${td} font-mono text-xs`}>/{p?.slug ?? d!.slug}</td>
            <td className={td}>
              {p?.status === "published" ? (
                <Badge tone="good">Published</Badge>
              ) : d ? (
                <Badge tone="warn">Built-in text</Badge>
              ) : (
                <Badge>Draft</Badge>
              )}
            </td>
            <td className={td}>{p ? when(p.updatedAt) : "—"}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}
