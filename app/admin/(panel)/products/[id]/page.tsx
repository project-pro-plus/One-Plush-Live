import { Suspense } from "react";
import { PageLoading } from "@/components/admin/ui";
import { notFound } from "next/navigation";
import { ProductEditor } from "@/components/admin/product-form";
import { emptyVariant, type ProductForm } from "@/components/admin/product-form-model";
import { PageHeader } from "@/components/admin/ui";
import { categoryOptions } from "@/lib/admin/catalog";
import { idParam, img, openPage, seoValue } from "@/lib/admin/load";
import { getSiteSettings } from "@/lib/config/site";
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
    Attribute.find().lean(),
  ]);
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
    variants: p
      ? p.variants.map((v) => ({
          id: String((v as unknown as { _id: unknown })._id),
          sku: v.sku,
          barcode: v.barcode ?? "",
          name: v.name ?? "",
          shadeName: v.shade?.name ?? "",
          shadeHex: v.shade?.hex ?? "",
          shadeFamily: v.shade?.family ?? "",
          size: v.size ?? "",
          price: rs(v.priceCents),
          compareAt: rs(v.compareAtCents),
          cost: rs(v.costCents),
          stock: String(v.stock),
          lowStockThreshold: String(v.lowStockThreshold),
          weightGrams: v.weightGrams == null ? "" : String(v.weightGrams),
          image: img(v.image),
          isDefault: v.isDefault,
          active: v.active,
          reserved: v.reserved,
        }))
      : [{ ...emptyVariant(), isDefault: true }],
    availability: p?.availability ?? "ready",
    preOrderEtaDays: p?.preOrderEtaDays ? String(p.preOrderEtaDays) : "",
    attributes: {
      skinTypes: p?.attributes?.skinTypes ?? [],
      concerns: p?.attributes?.concerns ?? [],
      finish: p?.attributes?.finish ?? [],
      preferences: p?.attributes?.preferences ?? [],
    },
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
        attributes={Object.fromEntries(
          attrs.map((a) => [a.key, a.values.map((x) => ({ value: x.value, label: x.label }))]),
        )}
        preOrderDefault={getSiteSettings().preOrderEtaWorkingDays}
      />
    </>
  );
}
