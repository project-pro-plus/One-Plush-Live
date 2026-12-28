import { Suspense } from "react";
import { PageLoading } from "@/components/admin/ui";
import Link from "next/link";
import { ButtonLink, Empty, PageHeader, Table, td } from "@/components/admin/ui";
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
  const groups = [
    {
      title: "Filter attributes",
      about: "Shoppers use these to filter products. Tick them on each product.",
      rows: attrs.filter((a) => a.kind !== "variant"),
    },
    {
      title: "Variant attributes",
      about: "The sizes and colors offered when you add product variants.",
      rows: attrs.filter((a) => a.kind === "variant"),
    },
  ];
  return (
    <>
      <PageHeader
        title="Attributes"
        actions={<ButtonLink href="/admin/catalog/attributes/new">Add filter attribute</ButtonLink>}
      />
      <div className="space-y-8">
        {groups.map((g) => (
          <section key={g.title}>
            <h2 className="text-lg">{g.title}</h2>
            <p className="mt-1 mb-3 text-sm text-taupe-strong">{g.about}</p>
            {g.rows.length ? (
              <Table head={["Attribute", "Key", "Values"]}>
                {g.rows.map((a) => (
                  <tr key={String(a._id)}>
                    <td className={td}>
                      <Link href={`/admin/catalog/attributes/${a._id}`} className="font-medium hover:underline">
                        {a.name}
                      </Link>
                    </td>
                    <td className={`${td} font-mono text-xs`}>{a.key}</td>
                    <td className={td}>{a.values.map((v) => v.label).join(", ") || "—"}</td>
                  </tr>
                ))}
              </Table>
            ) : (
              <Empty>None yet.</Empty>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
