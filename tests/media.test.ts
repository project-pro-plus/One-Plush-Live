import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { processImage, ImageRejectedError } from "@/lib/media/process";
import { checkUpload, MEDIA_WIDTHS, UPLOAD_SLOTS, widthsFor } from "@/lib/media/slots";
import { mediaLoader } from "@/lib/media/url";

describe("widthsFor", () => {
  it("lists every standard width below the output, plus the output width", () => {
    expect(widthsFor(1600, 1920)).toEqual([128, 384, 640, 828, 1080, 1440, 1600]);
    expect(widthsFor(4000, 1920)).toEqual([128, 384, 640, 828, 1080, 1440, 1920]);
    expect(widthsFor(300, 1920)).toEqual([128, 300]);
  });
});

describe("mediaLoader", () => {
  const src = "https://media.oneplush.lk/products/abc/w1440.webp";
  it("picks the smallest variant at least as wide as requested", () => {
    expect(mediaLoader({ src, width: 640, quality: 75 })).toBe("https://media.oneplush.lk/products/abc/w640.webp");
    expect(mediaLoader({ src, width: 700, quality: 75 })).toBe("https://media.oneplush.lk/products/abc/w828.webp");
    expect(mediaLoader({ src, width: 64, quality: 75 })).toBe("https://media.oneplush.lk/products/abc/w128.webp");
  });
  it("never asks for more than the largest variant", () => {
    expect(mediaLoader({ src, width: 1920, quality: 75 })).toBe(src);
  });
  it("handles a non-standard largest width", () => {
    const odd = "/dev-media/products/abc/w1600.webp";
    expect(mediaLoader({ src: odd, width: 1500, quality: 75 })).toBe(odd);
    expect(mediaLoader({ src: odd, width: 1440, quality: 75 })).toBe("/dev-media/products/abc/w1440.webp");
  });
  it("leaves other URLs alone", () => {
    expect(mediaLoader({ src: "/brand/logo.webp", width: 640, quality: 75 })).toBe("/brand/logo.webp");
  });
  it("only produces widths that exist", () => {
    for (const w of [1, 100, 500, 900, 1200, 2000]) {
      const m = /w(\d+)\.webp$/.exec(mediaLoader({ src, width: w, quality: 75 }))!;
      expect([...MEDIA_WIDTHS, 1440]).toContain(Number(m[1]));
    }
  });
});

describe("checkUpload", () => {
  const product = UPLOAD_SLOTS.product;
  it("accepts a correct 4:5 product photo with no messages", () => {
    expect(checkUpload(product, { bytes: 2e6, type: "image/webp", width: 1600, height: 2000 })).toEqual([]);
  });
  it("rejects SVG and GIF", () => {
    expect(checkUpload(product, { bytes: 1e4, type: "image/svg+xml", width: 0, height: 0 })[0].level).toBe("error");
    expect(checkUpload(product, { bytes: 1e4, type: "image/gif", width: 0, height: 0 })[0].level).toBe("error");
  });
  it("rejects files over 20 MB and warns over 10 MB", () => {
    expect(checkUpload(product, { bytes: 21e6, type: "image/jpeg", width: 1600, height: 2000 })[0].level).toBe("error");
    expect(checkUpload(product, { bytes: 12e6, type: "image/jpeg", width: 1600, height: 2000 })[0].level).toBe(
      "warning",
    );
  });
  it("warns about the wrong ratio and small images", () => {
    const msgs = checkUpload(product, { bytes: 1e6, type: "image/jpeg", width: 800, height: 800 }).map(
      (c) => c.message,
    );
    expect(msgs.some((m) => m.includes("centre-cropped to 4:5"))).toBe(true);
    expect(msgs.some((m) => m.includes("Small image"))).toBe(true);
  });
  it("does not warn about ratio for logos (fitted, not cropped)", () => {
    const msgs = checkUpload(UPLOAD_SLOTS["brand-logo"], { bytes: 1e5, type: "image/png", width: 1200, height: 300 });
    expect(msgs).toEqual([]);
  });
});

describe("processImage (Sharp)", () => {
  const photo = (w: number, h: number) =>
    sharp({ create: { width: w, height: h, channels: 3, background: { r: 200, g: 150, b: 120 } } })
      .jpeg()
      .toBuffer();

  it("crops a 3:2 photo to 4:5 and makes WebP variants", async () => {
    const out = await processImage(await photo(3000, 2000), UPLOAD_SLOTS.product);
    expect(out.width / out.height).toBeCloseTo(0.8, 2);
    expect(out.width).toBe(1600); // 2000 tall × 0.8
    expect(out.variants.map((v) => v.width)).toEqual([128, 384, 640, 828, 1080, 1440, 1600]);
    for (const v of out.variants) {
      const meta = await sharp(v.body).metadata();
      expect(meta.format).toBe("webp");
      expect(meta.width).toBe(v.width);
      expect(meta.exif).toBeUndefined();
    }
    expect(out.blurDataURL.startsWith("data:image/webp;base64,")).toBe(true);
  });

  it("caps size at the slot maximum and accepts WebP input", async () => {
    const webp = await sharp({ create: { width: 4000, height: 2250, channels: 3, background: "#ccc" } })
      .webp()
      .toBuffer();
    const out = await processImage(webp, UPLOAD_SLOTS["hero-desktop"]);
    expect([out.width, out.height]).toEqual([1920, 1080]);
    expect(out.sourceFormat).toBe("webp");
  });

  it("keeps a logo's own shape and transparency", async () => {
    const png = await sharp({
      create: { width: 1200, height: 300, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .png()
      .toBuffer();
    const out = await processImage(png, UPLOAD_SLOTS["brand-logo"]);
    expect([out.width, out.height]).toEqual([640, 160]);
    expect((await sharp(out.variants.at(-1)!.body).metadata()).hasAlpha).toBe(true);
  });

  it("is content-addressed: same bytes, same hash", async () => {
    const buf = await photo(1200, 1500);
    const [a, b] = await Promise.all([
      processImage(buf, UPLOAD_SLOTS.product),
      processImage(buf, UPLOAD_SLOTS.product),
    ]);
    expect(a.hash).toBe(b.hash);
  });

  it("rejects SVG, GIF and non-images by their bytes", async () => {
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>alert(1)</script></svg>',
    );
    await expect(processImage(svg, UPLOAD_SLOTS.product)).rejects.toBeInstanceOf(ImageRejectedError);
    const gif = await sharp({ create: { width: 10, height: 10, channels: 3, background: "#000" } })
      .gif()
      .toBuffer();
    await expect(processImage(gif, UPLOAD_SLOTS.product)).rejects.toBeInstanceOf(ImageRejectedError);
    await expect(processImage(Buffer.from("not an image at all"), UPLOAD_SLOTS.product)).rejects.toBeInstanceOf(
      ImageRejectedError,
    );
  });
});
