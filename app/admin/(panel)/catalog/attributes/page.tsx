import { Suspense } from "react";
import { PageLoading } from "@/components/admin/ui";
import Link from "next/link";
import { Badge, ButtonLink, Empty, PageHeader, Table, td } from "@/components/admin/ui";
import { openPage } from "@/lib/admin/load";
import { Attribute } from "@/models";

export const metadata = { title: "Attributes" };

export default function AttributesPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <AttributesPageContent />
    </Suspense>
  );
}

async function AttributesPageContent() {
  await openPage("catalog:edit");
  const attrs = await Attribute.find().sort({ position: 1, name: 1 }).lean();
  return (
    <>
      <PageHeader
        title="Attributes"
        description="Skin type, concern, finish and preference become filters on listings and choices on products."
        actions={<ButtonLink href="/admin/catalog/attributes/new">Add attribute</ButtonLink>}
      />
      {attrs.length ? (
        <Table head={["Attribute", "Key", "Values", ""]}>
          {attrs.map((a) => (
            <tr key={String(a._id)}>
              <td className={td}>
                <Link href={`/admin/catalog/attributes/${a._id}`} className="font-medium hover:underline">
                  {a.name}
                </Link>
              </td>
              <td className={`${td} font-mono text-xs`}>{a.key}</td>
              <td className={td}>{a.values.map((v) => v.label).join(", ")}</td>
              <td className={td}>{a.filterable && <Badge>Filter</Badge>}</td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty>No attributes yet.</Empty>
      )}
    </>
  );
}
