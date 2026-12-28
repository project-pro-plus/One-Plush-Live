import { Suspense } from "react";
import Link from "next/link";
import { PageHeader, PageLoading, Table, td } from "@/components/admin/ui";
import { openPage } from "@/lib/admin/load";
import { contentPageSlugs, getContentPage } from "@/lib/content/pages";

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
  const pages = await Promise.all((await contentPageSlugs()).map(getContentPage));
  return (
    <>
      <PageHeader title="Pages" description="View only. The text of these pages is changed in the code." />
      <Table head={["Page", "Address"]}>
        {pages
          .filter((p) => p !== null)
          .map((p) => (
            <tr key={p.slug}>
              <td className={td}>
                <Link href={`/admin/content/pages/${p.slug}`} className="font-medium hover:underline">
                  {p.title}
                </Link>
              </td>
              <td className={`${td} font-mono text-xs`}>/{p.slug}</td>
            </tr>
          ))}
      </Table>
    </>
  );
}
