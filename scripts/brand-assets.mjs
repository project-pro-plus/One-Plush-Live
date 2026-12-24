/**
 * Generates every brand asset from the single supplied logo file.
 *
 *   npm run brand:assets
 *
 * Input : assets/brand/oneplush-logo-source.webp  (light wordmark on transparent)
 * Output: public/brand/*   – logo variants (light / dark / mono for print)
 *         app/icon.svg, app/icon.png, app/apple-icon.png, app/favicon.ico
 *         app/opengraph-image.png
 *
 * The favicon deliberately does NOT use the wordmark (it is unreadable at
 * 16–32px). It is a thin "OP" monogram in champagne on ink instead.
 */
import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const SRC = path.join(root, "assets/brand/oneplush-logo-source.webp");
const PUB = path.join(root, "public/brand");
const APP = path.join(root, "app");

const INK = { r: 0x1a, g: 0x17, b: 0x15 };
const IVORY = "#faf7f2";
const CHAMPAGNE = "#c9a96e";

await mkdir(PUB, { recursive: true });

/* ---------- 1. Trim the transparent padding around the wordmark ---------- */
const trimmed = await sharp(SRC).trim({ threshold: 1 }).png().toBuffer();
const { width: tw, height: th } = await sharp(trimmed).metadata();
console.log(`trimmed logo: ${tw}×${th}`);

// Original light logo (kept as PNG at the path named in the brief).
await sharp(trimmed).png({ compressionLevel: 9 }).toFile(path.join(PUB, "oneplush-logo.png"));

/** Re-colours the logo to a flat colour while keeping its alpha (anti-aliasing). */
async function tint(buf, { r, g, b }) {
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
  }
  return sharp(data, { raw: info }).png().toBuffer();
}

// Display widths: header logo shows at ≤ 220px CSS → 440px covers 2× screens.
const LOGO_W = 480;
const light = await sharp(trimmed).resize({ width: LOGO_W }).webp({ quality: 90, alphaQuality: 100 }).toBuffer();
const darkFull = await tint(trimmed, INK);
const dark = await sharp(darkFull).resize({ width: LOGO_W }).webp({ quality: 90, alphaQuality: 100 }).toBuffer();
await writeFile(path.join(PUB, "oneplush-logo-light.webp"), light);
await writeFile(path.join(PUB, "oneplush-logo-dark.webp"), dark);

// Pure black version for thermal invoice printing (Phase 8). PNG = crisp edges.
const mono = await tint(trimmed, { r: 0, g: 0, b: 0 });
await sharp(mono).resize({ width: 560 }).png({ compressionLevel: 9 }).toFile(path.join(PUB, "oneplush-logo-mono.png"));

const ratio = tw / th;
console.log(`logo aspect ratio ${ratio.toFixed(3)} (use for width/height props)`);

/* ---------- 2. Favicon: "OP" monogram ---------- */
const iconSvg = (
  size,
  rounded = true,
) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 32 32">
  <rect width="32" height="32" rx="${rounded ? 6 : 0}" fill="#1a1715"/>
  <g fill="none" stroke="${CHAMPAGNE}" stroke-width="1.6" stroke-linecap="round">
    <circle cx="13.25" cy="16" r="7.25"/>
    <path d="M18.75 8.75V23.25M18.75 8.75h3.1a3.9 3.9 0 0 1 0 7.8h-3.1"/>
  </g>
</svg>`;

await writeFile(path.join(APP, "icon.svg"), iconSvg(32));
const png32 = await sharp(Buffer.from(iconSvg(256)))
  .resize(32)
  .png()
  .toBuffer();
const png48 = await sharp(Buffer.from(iconSvg(256)))
  .resize(48)
  .png()
  .toBuffer();
// Apple touch icons are masked by iOS, so no rounded corners.
await sharp(Buffer.from(iconSvg(512, false)))
  .resize(180)
  .png()
  .toFile(path.join(APP, "apple-icon.png"));
await sharp(Buffer.from(iconSvg(512)))
  .resize(512)
  .png()
  .toFile(path.join(PUB, "icon-512.png"));
await sharp(Buffer.from(iconSvg(512)))
  .resize(192)
  .png()
  .toFile(path.join(PUB, "icon-192.png"));

/** Minimal .ico writer: ICO files may embed PNG payloads directly. */
function toIco(pngs) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  let offset = 6 + 16 * pngs.length;
  const entries = pngs.map(({ size, buf }) => {
    const e = Buffer.alloc(16);
    e.writeUInt8(size >= 256 ? 0 : size, 0);
    e.writeUInt8(size >= 256 ? 0 : size, 1);
    e.writeUInt8(0, 2);
    e.writeUInt8(0, 3);
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(buf.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += buf.length;
    return e;
  });
  return Buffer.concat([header, ...entries, ...pngs.map((p) => p.buf)]);
}
await writeFile(
  path.join(APP, "favicon.ico"),
  toIco([
    { size: 32, buf: png32 },
    { size: 48, buf: png48 },
  ]),
);

/* ---------- 3. Open Graph image (1200×630) ---------- */
const ogLogoW = 760;
const ogLogo = await sharp(trimmed).resize({ width: ogLogoW }).png().toBuffer();
const ogLogoH = Math.round(ogLogoW / ratio);
const ogBg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <defs>
    <radialGradient id="g" cx="50%" cy="40%" r="75%">
      <stop offset="0" stop-color="#2b2522"/><stop offset="1" stop-color="#14110f"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#g)"/>
  <rect x="28" y="28" width="1144" height="574" fill="none" stroke="${CHAMPAGNE}" stroke-opacity=".45"/>
</svg>`;
await sharp(Buffer.from(ogBg))
  .composite([{ input: ogLogo, left: Math.round((1200 - ogLogoW) / 2), top: Math.round((630 - ogLogoH) / 2) }])
  .png({ compressionLevel: 9, palette: true })
  .toFile(path.join(APP, "opengraph-image.png"));

console.log("brand assets written", { IVORY });
