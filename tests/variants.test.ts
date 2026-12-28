import { describe, expect, it } from "vitest";
import { productInput } from "@/lib/admin/product-schema";
import {
  baseFrom,
  inheritPrice,
  ownPrice,
  sameColor,
  toStored,
  toTyped,
  variantLabel,
} from "@/lib/catalog/variant-base";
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

  it("takes a size or color from the variants only when they all share it", () => {
    const red = { name: "Red", hex: "#AA0000" };
    const base = baseFrom([
      { priceCents: 100, size: "10 ml", color: red },
      { priceCents: 200, size: "20 ml", color: { ...red, hex: "#aa0000" }, isDefault: true },
    ]);
    expect(base).toEqual({
      priceCents: 200,
      compareAtCents: undefined,
      size: undefined,
      color: { ...red, hex: "#aa0000" },
    });
    expect(sameColor(undefined, {})).toBe(true);
    expect(variantLabel({ color: red, size: "10 ml" })).toBe("Red · 10 ml");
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
    size: "10 ml",
    availability: "ready",
    status: "draft",
    variants: [variant],
  };
  const paths = (x: unknown) => productInput.safeParse(x).error?.issues.map((i) => i.path.join(".")) ?? [];

  it("accepts variants that leave everything to the product", () => {
    const d = productInput.parse(product);
    expect(d.price).toBe(500000);
    expect(d.variants[0]).toMatchObject({ price: null, sale: null, size: "", colorName: "" });
  });

  it("refuses missing prices, sales above the price, unnamed colors and repeated choices", () => {
    expect(paths({ ...product, price: "" })).toContain("price");
    expect(paths({ ...product, sale: "5000" })).toContain("sale");
    expect(paths({ ...product, variants: [{ ...variant, sale: "6000" }] })).toContain("variants.0.sale");
    expect(paths({ ...product, variants: [{ ...variant, price: "7000", sale: "6000" }] })).toEqual([]);
    expect(paths({ ...product, variants: [{ ...variant, colorHex: "#aa0000" }] })).toContain("variants.0.colorName");
    expect(paths({ ...product, variants: [variant, { sku: "A-2", stock: 1, size: "10 ML" }] })).toContain(
      "variants.1.size",
    );
    expect(paths({ ...product, variants: [{ ...variant, barcode: "1" }] })).toContain("variants.0");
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
