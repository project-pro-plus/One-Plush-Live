import { describe, expect, it } from "vitest";
import { editedVariants, usageOf } from "@/lib/admin/attribute-usage";
import { attributeInput } from "@/lib/admin/catalog-schemas";
import { productInput } from "@/lib/admin/product-schema";
import { baseFrom, inheritPrice, ownPrice, toStored, toTyped, variantLabel } from "@/lib/catalog/variant-base";
import { pickVariant, syncImported, toOptions, typesOf, valuesOf, withUnit } from "@/lib/catalog/variant-types";
import { usualTypes } from "../scripts/usual-types";
import { MAX_VIDEO_BYTES, VIDEO_KEY, videoKind } from "@/lib/media/video";

describe("variant inheritance", () => {
  const usual = { price: 5000, sale: 4000 };

  it("follows the product until a variant has its own price", () => {
    expect(inheritPrice(usual, { price: null, sale: null })).toEqual(usual);
    expect(inheritPrice(usual, { price: null, sale: 3000 })).toEqual({ price: 5000, sale: 3000 });
    expect(inheritPrice(usual, { price: 9000, sale: null })).toEqual({ price: 9000, sale: null });
    expect(inheritPrice(usual, { price: 9000, sale: 8000 })).toEqual({ price: 9000, sale: 8000 });
  });

  it("opens a saved variant with the same result it was saved with", () => {
    const prices = [
      { price: 5000, sale: 4000 },
      { price: 5000, sale: null },
      { price: 5000, sale: 3000 },
      { price: 9000, sale: null },
      { price: 9000, sale: 8000 },
    ];
    for (const base of prices) {
      for (const v of prices) expect(inheritPrice(base, ownPrice(base, v))).toEqual(v);
      expect(ownPrice(base, base)).toEqual({ price: null, sale: null });
      expect(toTyped(toStored(base))).toEqual(base);
    }
  });

  it("stores the sale price as what is charged", () => {
    expect(toStored(usual)).toEqual({ priceCents: 4000, compareAtCents: 5000 });
  });

  it("takes the usual price from the default variant", () => {
    expect(baseFrom([{ priceCents: 100 }, { priceCents: 200, isDefault: true }]).priceCents).toBe(200);
  });
});

describe("variant types", () => {
  const red = { name: "Red", hex: "#aa0000" };

  it("reads them from products saved before they had any", () => {
    expect(typesOf({ variants: [{ size: "50ml" }, { size: "34 ml (travel)" }] })).toEqual(["size-ml"]);
    expect(typesOf({ variants: [{ size: "8 g (mini)", color: red }] })).toEqual(["color", "size-g"]);
    expect(typesOf({ variants: [{ size: "50 ml" }, { size: "20 g" }] })).toEqual(["size"]);
    expect(typesOf({ variants: [{}] })).toEqual([]);
    expect(typesOf({ variantTypes: [], variants: [{ size: "50 ml" }] })).toEqual([]);
    expect(valuesOf({ size: "8 g (mini)", color: red }, ["color", "size-g"])).toEqual({
      color: "Red",
      "size-g": "8 g (mini)",
    });
  });

  it("stores and reads back every value, with the first size kept for filters", () => {
    const types = ["color", "size-ml", "scent"];
    const values = { color: "Red", "size-ml": "50 ml", scent: "Rose" };
    const stored = { color: red, ...toOptions(values, types) };
    expect(stored.size).toBe("50 ml");
    expect(valuesOf(stored, types)).toEqual(values);
    expect(variantLabel(stored)).toBe("Red · 50 ml · Rose");
    expect(variantLabel({ color: red, size: "10 ml" })).toBe("Red · 10 ml");
    // A value that is missing never borrows the size of another type.
    expect(valuesOf({ size: "50 ml", options: [{ key: "size-ml", value: "50 ml" }] }, ["size-g"])).toEqual({
      "size-g": "",
    });
  });

  it("adds the unit to a plain number only", () => {
    expect(["50", "50ml", " 1.7 ML ", "34 ml (travel)", "Mini", "50 g"].map((v) => withUnit(v, "ml"))).toEqual([
      "50 ml",
      "50 ml",
      "1.7 ml",
      "34 ml (travel)",
      "Mini",
      "50 g",
    ]);
    expect(withUnit("50", "")).toBe("50");
  });

  it("follows an import without losing the other choices", () => {
    const { types, options } = syncImported(
      ["size-ml", "scent"],
      [
        {
          size: "75 ml",
          color: red,
          options: [
            { key: "size-ml", value: "50 ml" },
            { key: "scent", value: "Rose" },
          ],
        },
      ],
    );
    expect(types).toEqual(["color", "size-ml", "scent"]);
    expect(options[0]).toEqual([
      { key: "size-ml", value: "75 ml" },
      { key: "scent", value: "Rose" },
    ]);
  });

  it("keeps the shopper's other choices when one changes", () => {
    const v = (id: string, size: string, scent: string) => ({
      id,
      options: [
        { key: "size-ml", value: size },
        { key: "scent", value: scent },
      ],
    });
    const all = [
      v("a", "10 ml", "Rose"),
      v("b", "50 ml", "Citrus"),
      v("c", "50 ml", "Rose"),
      v("d", "90 ml", "Citrus"),
    ];
    expect(pickVariant(all, all[0], "size-ml", "50 ml")).toMatchObject({ variant: { id: "c" }, exact: true });
    expect(pickVariant(all, all[0], "size-ml", "90 ml")).toMatchObject({ variant: { id: "d" }, exact: false });
    expect(pickVariant(all, all[0], "size-ml", "1 ml")).toEqual({ variant: undefined, exact: false });
  });

  it("offers the shop's own sizes in order", () => {
    const types = usualTypes(["8 g (mini)", "50ml", "34 ml (travel)"]);
    expect(types.map((t) => t.key)).toEqual(["color", "size-ml", "size-g", "pack", "scent"]);
    expect(types[1].values.map((v) => v.label)).toEqual(
      "10 ml,15 ml,30 ml,34 ml (travel),50 ml,75 ml,100 ml,150 ml,200 ml,250 ml".split(","),
    );
    expect(types[2].values[1].label).toBe("8 g (mini)");
    for (const t of types) expect(attributeInput.safeParse({ ...t, values: t.values }).error?.issues ?? []).toEqual([]);
  });
});

describe("editing an attribute that products use", () => {
  const values = [
    { value: "50-ml", label: "50 ml" },
    { value: "90-ml", label: "90 ml" },
  ];
  const product = {
    _id: "p",
    title: "Mist",
    variantTypes: ["size-ml", "scent"],
    variants: ["50 ml", "90 ml"].map((size, i) => ({
      _id: i,
      name: i ? "Big one" : "50 ml",
      size,
      options: [
        { key: "size-ml", value: size },
        { key: "scent", value: "Rose" },
      ],
    })),
  };

  it("counts the products per value", () => {
    const size = { kind: "variant", key: "size-ml", values: [...values, { value: "10-ml", label: "10 ml" }] };
    expect(usageOf(size, [product])).toEqual({ total: 1, byValue: { "50-ml": 1, "90-ml": 1 } });
    expect(usageOf({ ...size, key: "pack" }, [product]).total).toBe(0);
    const old = { _id: 1, title: "Old", variants: [{ _id: 1, size: "50 ml" }], attributes: { finish: ["matte"] } };
    expect(usageOf(size, [old]).byValue).toEqual({ "50-ml": 1 });
    const finish = { kind: "filter", key: "finish", values: [{ value: "matte", label: "Matte" }] };
    expect(usageOf(finish, [old, product])).toEqual({ total: 1, byValue: { matte: 1 } });
  });

  it("changes the variants that use the value, and nothing else", () => {
    const { changes, clash } = editedVariants(product, "size-ml", values, [
      { value: "50-ml", label: "55 ml" },
      values[1],
    ]);
    expect(clash).toBe(false);
    expect(changes).toEqual([
      {
        id: 0,
        dropName: true,
        set: {
          size: "55 ml",
          options: [
            { key: "size-ml", value: "55 ml" },
            { key: "scent", value: "Rose" },
          ],
        },
      },
    ]);
    const swapped = values.map((v, i) => ({ ...v, label: values[1 - i].label }));
    expect(editedVariants(product, "size-ml", values, swapped).changes.map((x) => x.set.size)).toEqual([
      "90 ml",
      "50 ml",
    ]);
  });

  it("notices when two variants would become the same", () => {
    const [first] = values;
    expect(editedVariants(product, "size-ml", [first], [{ ...first, label: "90 ml" }]).clash).toBe(true);
  });

  it("follows a new swatch unless the product has its own", () => {
    const red = { value: "red", label: "Red", hex: "#aa0000" };
    const p = {
      _id: "p",
      title: "Lip",
      variants: ["#AA0000", "#ff0000"].map((hex, i) => ({ _id: i, color: { name: "Red", hex }, size: `${i + 1} g` })),
    };
    const { changes } = editedVariants(p, "color", [red], [{ ...red, label: "Ruby", hex: "#bb0000" }]);
    expect(changes.map((x) => x.set.color)).toEqual([
      { name: "Ruby", hex: "#bb0000" },
      { name: "Ruby", hex: "#ff0000" },
    ]);
    expect(changes[0].set.size).toBe("1 g");
  });
});

describe("product form", () => {
  const variant = { sku: "A-1", stock: 1 };
  const product = {
    title: "Blush",
    slug: "blush",
    brand: "a".repeat(24),
    categories: ["b".repeat(24)],
    price: "5000",
    availability: "ready",
    status: "draft",
    variants: [variant],
  };
  const paths = (x: unknown) => productInput.safeParse(x).error?.issues.map((i) => i.path.join(".")) ?? [];

  it("accepts one plain variant that follows the product", () => {
    const d = productInput.parse(product);
    expect(d.price).toBe(500000);
    expect(d.variants[0]).toMatchObject({ price: null, sale: null, options: {} });
  });

  it("refuses missing prices, and sales above the price", () => {
    expect(paths({ ...product, price: "" })).toContain("price");
    expect(paths({ ...product, sale: "5000" })).toContain("sale");
    expect(paths({ ...product, variants: [{ ...variant, sale: "6000" }] })).toContain("variants.0.sale");
    expect(paths({ ...product, variants: [{ ...variant, price: "7000", sale: "6000" }] })).toEqual([]);
    expect(paths({ ...product, variants: [{ ...variant, barcode: "1" }] })).toContain("variants.0");
  });

  it("wants one different value per variant type", () => {
    const withTypes = (variantTypes: string[], ...options: Record<string, string>[]) =>
      paths({ ...product, variantTypes, variants: options.map((o, i) => ({ sku: `A-${i}`, stock: 1, options: o })) });
    expect(withTypes(["size-ml"], { "size-ml": "10 ml" }, { "size-ml": "50 ml" })).toEqual([]);
    expect(withTypes(["size-ml"], { "size-ml": "10 ml" }, {})).toEqual(["variants.1.options.size-ml"]);
    expect(withTypes(["size-ml"], { "size-ml": "10 ml" }, { "size-ml": "10 ML" })).toEqual([
      "variants.1.options.size-ml",
    ]);
    expect(withTypes([], {}, {})).toEqual(["variantTypes"]);
    expect(withTypes(["size-ml", "size-ml"], { "size-ml": "10 ml" })).toContain("variantTypes");
    const unnamed = { ...variant, options: { color: "" }, colorHex: "#aa0000" };
    expect(paths({ ...product, variantTypes: ["color"], variants: [unnamed] })).toEqual(["variants.0.options.color"]);
    // A variant that is switched off may stay unfinished.
    const off = { sku: "A-2", stock: 0, active: false };
    const on = { ...variant, options: { scent: "Rose" } };
    expect(paths({ ...product, variantTypes: ["scent"], variants: [on, off] })).toEqual([]);
  });

  it("only takes videos uploaded to the media bucket", () => {
    expect(paths({ ...product, videoUrl: "https://example.com/a.mp4" })).toContain("videoUrl");
    expect(paths({ ...product, videoUrl: `videos/${"a1".repeat(12)}.mp4` })).toEqual([]);
  });
});

describe("video files", () => {
  const file = (s: string) => new Uint8Array(Buffer.from(s, "latin1"));
  it("knows real MP4 and WebM files", () => {
    expect(videoKind(file("\0\0\0\x20ftypisom\0\0\0\0"))).toBe("mp4");
    expect(videoKind(file("\x1a\x45\xdf\xa3\0\0\0\0\0\0\0\0"))).toBe("webm");
    for (const bad of ["\0\0\0\x20ftypqt  \0\0", "\0\0\0\x20ftypavif\0\0", "<html><body></body>", "GIF89a"])
      expect(videoKind(file(bad))).toBeNull();
    expect(MAX_VIDEO_BYTES).toBe(3 * 1024 * 1024);
    expect(VIDEO_KEY.test("videos/../secret.mp4")).toBe(false);
  });
});
