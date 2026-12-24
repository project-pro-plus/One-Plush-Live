import Link from "next/link";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { formatLKR } from "@/lib/format";
import { getSiteSettings } from "@/lib/config/site";
import { humanize } from "@/lib/catalog/filters";
import type { ProductDetail } from "@/lib/catalog/types";

/** Plain text → paragraphs (blank line = new paragraph). React escapes the text, so no HTML gets through. */
/** Text from the admin editor is cleaned HTML; older plain text is split into paragraphs. */
function Paragraphs({ text }: { text: string }) {
  if (text.trimStart().startsWith("<")) return <div className="prose-lux" dangerouslySetInnerHTML={{ __html: text }} />;
  return (
    <div className="space-y-3">
      {text
        .split(/\n{2,}/)
        .filter((t) => t.trim())
        .map((t, i) => (
          <p key={i} className="whitespace-pre-line">
            {t.trim()}
          </p>
        ))}
    </div>
  );
}

/** Details · Key Benefits · How to Use · Ingredients · Shipping & Returns. Empty sections are left out. */
export function ProductInfo({ product, preOrderEta }: { product: ProductDetail; preOrderEta: string }) {
  const settings = getSiteSettings();
  const { attributes: a } = product;
  const facts = [
    ["Skin type", a.skinTypes],
    ["Good for", a.concerns],
    ["Finish", a.finish],
    ["Preferences", a.preferences],
  ].filter((f): f is [string, string[]] => f[1].length > 0);

  const sections = [
    (product.description || facts.length > 0) && {
      id: "details",
      title: "Details",
      body: (
        <>
          <Paragraphs text={product.description} />
          {facts.length > 0 && (
            <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
              {facts.map(([label, values]) => (
                <div key={label} className="contents">
                  <dt className="text-ink">{label}</dt>
                  <dd>{values.map(humanize).join(", ")}</dd>
                </div>
              ))}
            </dl>
          )}
        </>
      ),
    },
    product.benefits.length > 0 && {
      id: "benefits",
      title: "Key benefits",
      body: (
        <ul className="list-disc space-y-2 pl-4 marker:text-champagne">
          {product.benefits.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      ),
    },
    product.howToUse && { id: "how-to-use", title: "How to use", body: <Paragraphs text={product.howToUse} /> },
    product.ingredients && {
      id: "ingredients",
      title: "Ingredients",
      body: <Paragraphs text={product.ingredients} />,
    },
    {
      id: "shipping",
      title: "Shipping & returns",
      body: (
        <div className="space-y-3">
          <p>
            {product.availability === "preorder"
              ? `This is a pre-order: it is imported for you and takes about ${preOrderEta}.`
              : `Ready to dispatch in ${settings.readyToDispatchDays}.`}{" "}
            Free island-wide delivery on orders over {formatLKR(settings.freeDeliveryThreshold)}.
          </p>
          <p>
            Read more about{" "}
            <Link href="/delivery" className="text-ink underline underline-offset-4">
              delivery
            </Link>{" "}
            and{" "}
            <Link href="/returns" className="text-ink underline underline-offset-4">
              returns &amp; exchanges
            </Link>
            .
          </p>
        </div>
      ),
    },
  ].filter((s) => !!s);

  return (
    <Accordion type="multiple" defaultValue={["details"]} className="border-t border-line">
      {sections.map((s) => (
        <AccordionItem key={s.id} value={s.id} className="border-line">
          <AccordionTrigger className="rounded-none py-5 text-xs font-medium tracking-[0.16em] uppercase hover:no-underline">
            {s.title}
          </AccordionTrigger>
          <AccordionContent className="text-[0.9375rem] leading-relaxed text-taupe-strong">{s.body}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
