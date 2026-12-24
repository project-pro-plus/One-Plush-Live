import { Suspense } from "react";
import { PageLoading } from "@/components/admin/ui";
import Link from "next/link";
import { Badge, ButtonLink, Empty, PageHeader, Table, td } from "@/components/admin/ui";
import { openPage } from "@/lib/admin/load";
import { Brand, Product } from "@/models";

export const metadata = { title: "Brands" };

export default function BrandsPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <BrandsPageContent />
    </Suspense>
  );
}

async function BrandsPageContent() {
  await openPage("catalog:edit");
  const [brands, counts] = await Promise.all([
    Brand.find().sort({ featured: -1, position: 1, name: 1 }).lean(),
    Product.aggregate<{ _id: unknown; n: number }>([{ $group: { _id: "$brand", n: { $sum: 1 } } }]),
  ]);
  const n = new Map(counts.map((c) => [String(c._id), c.n]));
  return (
    <>
      <PageHeader title="Brands" actions={<ButtonLink href="/admin/catalog/brands/new">Add brand</ButtonLink>} />
      {brands.length ? (
        <Table head={["Brand", "Origin", "Products", "Status"]}>
          {brands.map((b) => (
            <tr key={String(b._id)} className="hover:bg-cream/50">
              <td className={td}>
                <Link href={`/admin/catalog/brands/${b._id}`} className="font-medium hover:underline">
                  {b.name}
                </Link>
                {b.featured && (
                  <span className="ml-2">
                    <Badge>Featured</Badge>
                  </span>
                )}
              </td>
              <td className={td}>{[b.origin, b.country].filter(Boolean).join(", ") || "—"}</td>
              <td className={td}>{n.get(String(b._id)) ?? 0}</td>
              <td className={td}>{b.active ? <Badge tone="good">Shown</Badge> : <Badge>Hidden</Badge>}</td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty>No brands yet.</Empty>
      )}
    </>
  );
}
