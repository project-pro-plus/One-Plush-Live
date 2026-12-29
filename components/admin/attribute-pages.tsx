import Link from "next/link";
import { notFound } from "next/navigation";
import { AttributeForm } from "@/components/admin/catalog-forms";
import { ButtonLink, Empty, PageHeader, Table, td } from "@/components/admin/ui";
import { idParam, openPage } from "@/lib/admin/load";
import { USAGE_FIELDS, usageOf, type UsingProduct } from "@/lib/admin/attribute-usage";
import { Attribute, Product } from "@/models";

/** Filter and variant attributes are the same records with a different use, on their own pages. */
const KINDS = {
  filter: {
    path: "/admin/catalog/attributes",
    title: "Filter attributes",
    one: "filter attribute",
    about: "Every attribute here is a filter in the shop and a list to tick on each product.",
  },
  variant: {
    path: "/admin/catalog/variant-attributes",
    title: "Variant attributes",
    one: "variant attribute",
    about:
      "What the variants of a product can differ in. Each product chooses the ones it uses; each variant then takes one of these values or its own.",
  },
} as const;
export type AttributeKind = keyof typeof KINDS;

const SHOWN = 12;

export async function AttributeList({ kind }: { kind: AttributeKind }) {
  await openPage("catalog:edit");
  const k = KINDS[kind];
  const rows = (await Attribute.find().sort({ position: 1, name: 1 }).lean()).filter(
    (a) => (a.kind === "variant") === (kind === "variant"),
  );
  return (
    <>
      <PageHeader
        title={k.title}
        description={k.about}
        actions={<ButtonLink href={`${k.path}/new`}>Add {k.one}</ButtonLink>}
      />
      {rows.length ? (
        <Table head={["Name", "Values", ""]}>
          {rows.map((a) => (
            <tr key={String(a._id)}>
              <td className={`${td} whitespace-nowrap`}>
                <Link href={`${k.path}/${a._id}`} className="font-medium hover:underline">
                  {a.name}
                </Link>
                <p className="text-xs text-taupe-strong">
                  {a.values.length} value{a.values.length === 1 ? "" : "s"}
                </p>
              </td>
              <td className={td}>
                <ul className="flex flex-wrap gap-1.5">
                  {a.values.slice(0, SHOWN).map((v) => (
                    <li key={v.value} className="flex items-center gap-1.5 border border-line px-2 py-0.5 text-xs">
                      {v.hex && (
                        <span
                          aria-hidden="true"
                          className="size-3 rounded-full border border-line"
                          style={{ background: v.hex }}
                        />
                      )}
                      {v.label}
                    </li>
                  ))}
                  {a.values.length > SHOWN && (
                    <li className="px-1 py-0.5 text-xs text-taupe-strong">+{a.values.length - SHOWN} more</li>
                  )}
                </ul>
              </td>
              <td className={`${td} text-right`}>
                <Link
                  href={`${k.path}/${a._id}`}
                  aria-label={`Edit ${a.name}`}
                  className="text-xs tracking-[0.12em] uppercase hover:underline"
                >
                  Edit
                </Link>
              </td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty>None yet.</Empty>
      )}
    </>
  );
}

export async function AttributeEdit({ kind, param }: { kind: AttributeKind; param: string }) {
  await openPage("catalog:edit");
  const k = KINDS[kind];
  const id = idParam(param);
  const a = id ? await Attribute.findById(id).lean() : null;
  if (id && (!a || (a.kind === "variant") !== (kind === "variant"))) notFound();
  const products = a ? ((await Product.find().select(USAGE_FIELDS).lean()) as unknown as UsingProduct[]) : [];
  return (
    <>
      <PageHeader title={a?.name ?? `New ${k.one}`} back={{ href: k.path, label: k.title }} />
      <AttributeForm
        id={id}
        path={k.path}
        usage={a ? usageOf(a, products) : { total: 0, byValue: {} }}
        initial={{
          kind,
          key: a?.key ?? "",
          name: a?.name ?? "",
          unit: a?.unit ?? "",
          values: (a?.values ?? []).map((v) => ({ value: v.value, label: v.label, hex: v.hex ?? undefined })),
          position: a?.position ?? 0,
        }}
      />
    </>
  );
}
