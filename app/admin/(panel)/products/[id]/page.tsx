import { Suspense } from "react";
import { PageLoading } from "@/components/admin/ui";
import { notFound } from "next/navigation";
import { ProductEditor } from "@/components/admin/product-form";
import { emptyVariant, type ProductForm } from "@/components/admin/product-form-model";
import { PageHeader } from "@/components/admin/ui";
import { categoryOptions } from "@/lib/admin/catalog";
import { idParam, img, openPage, seoValue } from "@/lib/admin/load";
import { getSiteSettings } from "@/lib/config/site";
import { baseFrom, ownPrice, toTyped, variantLabel, type StoredPrice } from "@/lib/catalog/variant-base";
import { filterValuesOf } from "@/lib/catalog/filter-values";
import { typeName, typesOf, valuesOf } from "@/lib/catalog/variant-types";
import type { MediaAsset } from "@/lib/media/url";
import { Attribute, Brand, Product } from "@/models";

export const metadata = { title: "Product" };

const rs = (c: number | null | undefined) => (c == null ? "" : String(c / 100));

export default function ProductPage(props: PageProps<"/admin/products/[id]">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <ProductPageContent {...props} />
    </Suspense>
  );
}

async function ProductPageContent({ params }: PageProps<"/admin/products/[id]">) {
  await openPage("products:edit");
  const id = idParam((await params).id);
  const p = id ? await Product.findById(id).select("+variants.costCents").lean() : null;
  if (id && !p) notFound();
  const [brands, cats, attrs] = await Promise.all([
    Brand.find().sort({ name: 1 }).select("name").lean(),
    categoryOptions(),
    Attribute.find().sort({ position: 1, name: 1 }).lean(),
  ]);
  // A product saved before it had a price of its own takes it from its variants.
  const base: StoredPrice | null = p && (p.base?.priceCents != null ? (p.base as StoredPrice) : baseFrom(p.variants));
  const usual = base ? toTyped(base) : { price: 0, sale: null };
  const types = p ? typesOf(p) : [];
  const variantTypes = attrs
    .filter((a) => a.kind === "variant")
    .map((a) => ({
      key: a.key,
      name: a.name,
      unit: a.unit ?? "",
      values: a.values.map((x) => ({ label: x.label, hex: x.hex ?? undefined })),
    }));
  // A type this product uses stays in the form even if it left the catalogue.
  for (const key of types)
    if (!variantTypes.some((t) => t.key === key)) variantTypes.push({ key, name: typeName(key), unit: "", values: [] });
  const initial: ProductForm = {
    title: p?.title ?? "",
    slug: p?.slug ?? "",
    brand: p ? String(p.brand) : "",
    categories: p
      ? [String(p.primaryCategory), ...p.categories.map(String).filter((c) => c !== String(p.primaryCategory))]
      : [],
    tags: (p?.tags ?? []).join(", "),
    shortDescription: p?.shortDescription ?? "",
    description: p?.description?.trimStart().startsWith("<")
      ? p.description
      : (p?.description ?? "")
          .split(/\n{2,}/)
          .filter(Boolean)
          .map((t) => `<p>${t.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p>`)
          .join(""),
    howToUse: p?.howToUse?.trimStart().startsWith("<")
      ? p.howToUse
      : p?.howToUse
        ? `<p>${p.howToUse.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p>`
        : "",
    ingredients: p?.ingredients ?? "",
    benefits: (p?.benefits ?? []).join("\n"),
    images: (p?.images ?? []).map(img).filter((x): x is MediaAsset => !!x),
    videoUrl: p?.videoUrl ?? "",
    price: p ? rs(usual.price) : "",
    sale: rs(usual.sale),
    variantTypes: types,
    variants: p
      ? p.variants.map((v) => {
          const own = ownPrice(usual, toTyped(v));
          return {
            id: String((v as unknown as { _id: unknown })._id),
            sku: v.sku,
            // A name that only repeats the choices is left empty, so it follows them when they change.
            name: [variantLabel({ ...v, name: null }), v.color?.name, v.size].includes(v.name) ? "" : (v.name ?? ""),
            price: rs(own.price),
            sale: rs(own.sale),
            options: valuesOf(v, types),
            colorHex: v.color?.hex ?? "",
            cost: rs(v.costCents),
            stock: String(v.stock),
            image: img(v.image),
            isDefault: v.isDefault,
            active: v.active,
            reserved: v.reserved,
          };
        })
      : [{ ...emptyVariant(), isDefault: true }],
    availability: p?.availability ?? "ready",
    preOrderEtaDays: p?.preOrderEtaDays ? String(p.preOrderEtaDays) : "",
    filterValues: p ? filterValuesOf(p) : [],
    flags: { featured: !!p?.flags?.featured, bestSeller: !!p?.flags?.bestSeller, newArrival: !!p?.flags?.newArrival },
    status: p?.status ?? "draft",
    seo: seoValue(p?.seo),
  };
  return (
    <>
      <PageHeader title={p?.title ?? "New product"} back={{ href: "/admin/products", label: "Products" }} />
      <ProductEditor
        id={id}
        initial={initial}
        brands={brands.map((b) => ({ id: String(b._id), name: b.name }))}
        categories={cats.map((c) => ({ id: c.id, label: c.label }))}
        filterAttributes={attrs
          .filter((a) => a.kind !== "variant")
          .map((a) => ({
            key: a.key,
            name: a.name,
            values: a.values.map((x) => ({ value: x.value, label: x.label })),
          }))}
        variantTypes={variantTypes}
        preOrderDefault={getSiteSettings().preOrderEtaWorkingDays}
      />
    </>
  );
}
