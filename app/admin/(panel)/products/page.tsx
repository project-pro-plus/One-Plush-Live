import { Suspense } from "react";
import { PageLoading } from "@/components/admin/ui";
import { ImportCsv, ProductTable } from "@/components/admin/product-table";
import {
  ButtonLink,
  Empty,
  FilterBar,
  FilterField,
  PageHeader,
  Pager,
  control,
  one,
  pageOf,
} from "@/components/admin/ui";
import { categoryOptions } from "@/lib/admin/catalog";
import { openPage } from "@/lib/admin/load";
import { listProducts } from "@/lib/admin/products";
import { Brand } from "@/models";

export const metadata = { title: "Products" };

export default function ProductsPage(props: PageProps<"/admin/products">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <ProductsPageContent {...props} />
    </Suspense>
  );
}

async function ProductsPageContent({ searchParams }: PageProps<"/admin/products">) {
  await openPage("products:view");
  const sp = await searchParams;
  // A fresh visit shows active products; "Any" is sent as status=all.
  const f = { q: one(sp.q), status: one(sp.status) || "active", brand: one(sp.brand), cat: one(sp.cat), stock: one(sp.stock) };
  const page = pageOf(sp.page);
  const [list, brands, cats] = await Promise.all([
    listProducts(f, page),
    Brand.find().sort({ name: 1 }).select("name").lean(),
    categoryOptions(),
  ]);
  const exportQuery = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
  return (
    <>
      <PageHeader
        title="Products"
        description={`${list.total} ${f.status === "all" ? "" : `${f.status} `}product${list.total === 1 ? "" : "s"}`}
        actions={
          <>
            <ButtonLink
              variant="outline"
              href={`/api/admin/products/export${exportQuery ? `?${exportQuery}` : ""}`}
              download
            >
              Export CSV
            </ButtonLink>
            <ButtonLink href="/admin/products/new">Add product</ButtonLink>
          </>
        }
      />
      <ImportCsv />
      <FilterBar>
        <FilterField label="Search">
          <input name="q" defaultValue={f.q} placeholder="Name or SKU" className={control} />
        </FilterField>
        <FilterField label="Status">
          <select name="status" defaultValue={f.status} className={control}>
            <option value="all">Any</option>
            <option value="active">Active</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </select>
        </FilterField>
        <FilterField label="Brand">
          <select name="brand" defaultValue={f.brand} className={control}>
            <option value="">Any</option>
            {brands.map((b) => (
              <option key={String(b._id)} value={String(b._id)}>
                {b.name}
              </option>
            ))}
          </select>
        </FilterField>
        <FilterField label="Category">
          <select name="cat" defaultValue={f.cat} className={control}>
            <option value="">Any</option>
            {cats.map((c) => (
              <option key={c.id} value={c.path}>
                {c.label}
              </option>
            ))}
          </select>
        </FilterField>
        <FilterField label="Stock">
          <select name="stock" defaultValue={f.stock} className={control}>
            <option value="">Any</option>
            <option value="out">Sold out</option>
            <option value="preorder">Pre-order</option>
          </select>
        </FilterField>
      </FilterBar>
      {list.rows.length ? <ProductTable rows={list.rows} /> : <Empty>No products match.</Empty>}
      <Pager page={page} pages={list.pages} params={sp} path="/admin/products" />
    </>
  );
}
