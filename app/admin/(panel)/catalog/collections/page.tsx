import { Suspense } from "react";
import { PageLoading } from "@/components/admin/ui";
import Link from "next/link";
import { Badge, ButtonLink, Empty, PageHeader, Table, td } from "@/components/admin/ui";
import { openPage } from "@/lib/admin/load";
import { ProductCollection } from "@/models";

export const metadata = { title: "Collections" };

export default function CollectionsPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <CollectionsPageContent />
    </Suspense>
  );
}

async function CollectionsPageContent() {
  await openPage("catalog:edit");
  const cols = await ProductCollection.find().sort({ name: 1 }).lean();
  return (
    <>
      <PageHeader
        title="Collections"
        description="Hand-picked sets such as “The Festive Edit”, each with its own page at /collections/…"
        actions={<ButtonLink href="/admin/catalog/collections/new">Add collection</ButtonLink>}
      />
      {cols.length ? (
        <Table head={["Collection", "Address", "Products", "Status"]}>
          {cols.map((c) => (
            <tr key={String(c._id)}>
              <td className={td}>
                <Link href={`/admin/catalog/collections/${c._id}`} className="font-medium hover:underline">
                  {c.name}
                </Link>
              </td>
              <td className={`${td} font-mono text-xs`}>/collections/{c.slug}</td>
              <td className={td}>{c.products.length}</td>
              <td className={td}>{c.active ? <Badge tone="good">Shown</Badge> : <Badge>Hidden</Badge>}</td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty>No collections yet.</Empty>
      )}
    </>
  );
}
