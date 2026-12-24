import { Suspense } from "react";
import { PageLoading } from "@/components/admin/ui";
import Link from "next/link";
import { Badge, ButtonLink, Empty, PageHeader, Table, td, when } from "@/components/admin/ui";
import { openPage } from "@/lib/admin/load";
import { Post } from "@/models";

export const metadata = { title: "Journal" };

export default function JournalAdminPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <JournalAdminPageContent />
    </Suspense>
  );
}

async function JournalAdminPageContent() {
  await openPage("content:edit");
  const posts = await Post.find()
    .sort({ publishedAt: -1, createdAt: -1 })
    .select("title slug status publishedAt updatedAt")
    .lean();
  return (
    <>
      <PageHeader
        title="Journal"
        description="“The Ritual Edit”: routines, launches and how-tos at /journal."
        actions={<ButtonLink href="/admin/content/journal/new">Write an article</ButtonLink>}
      />
      {posts.length ? (
        <Table head={["Article", "Status", "Published", "Updated"]}>
          {posts.map((p) => (
            <tr key={String(p._id)}>
              <td className={td}>
                <Link href={`/admin/content/journal/${p._id}`} className="font-medium hover:underline">
                  {p.title}
                </Link>
                <p className="font-mono text-xs text-taupe-strong">/journal/{p.slug}</p>
              </td>
              <td className={td}>
                {p.status === "published" ? <Badge tone="good">Published</Badge> : <Badge>Draft</Badge>}
              </td>
              <td className={td}>{when(p.publishedAt)}</td>
              <td className={td}>{when(p.updatedAt)}</td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty>No articles yet.</Empty>
      )}
    </>
  );
}
