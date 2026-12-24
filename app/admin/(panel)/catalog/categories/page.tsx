import { Suspense } from "react";
import { PageLoading } from "@/components/admin/ui";
import Link from "next/link";
import { Badge, ButtonLink, Empty, PageHeader, Table, td } from "@/components/admin/ui";
import { openPage } from "@/lib/admin/load";
import { Category, Product } from "@/models";

export const metadata = { title: "Categories" };

export default function CategoriesPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <CategoriesPageContent />
    </Suspense>
  );
}

async function CategoriesPageContent() {
  await openPage("catalog:edit");
  const [cats, counts] = await Promise.all([
    Category.find().sort({ path: 1 }).lean(),
    Product.aggregate<{ _id: string; n: number }>([
      { $unwind: "$categoryPaths" },
      { $group: { _id: "$categoryPaths", n: { $sum: 1 } } },
    ]),
  ]);
  const n = new Map(counts.map((c) => [c._id, c.n]));
  return (
    <>
      <PageHeader
        title="Categories"
        description="Sub-categories sit under their parent. Product counts include sub-categories."
        actions={<ButtonLink href="/admin/catalog/categories/new">Add category</ButtonLink>}
      />
      {cats.length ? (
        <Table head={["Category", "Address", "Products", "Status"]}>
          {cats.map((c) => (
            <tr key={String(c._id)} className="hover:bg-cream/50">
              <td className={td} style={{ paddingLeft: `${1 + c.level * 1.5}rem` }}>
                <Link href={`/admin/catalog/categories/${c._id}`} className="font-medium hover:underline">
                  {c.level > 0 && <span className="text-taupe">└ </span>}
                  {c.name}
                </Link>
              </td>
              <td className={`${td} font-mono text-xs`}>/c/{c.path}</td>
              <td className={td}>{n.get(c.path) ?? 0}</td>
              <td className={td}>
                {c.active ? <Badge tone="good">Shown</Badge> : <Badge>Hidden</Badge>}{" "}
                {!c.showInMenu && <Badge>Not in menu</Badge>}
              </td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty>No categories yet.</Empty>
      )}
    </>
  );
}
