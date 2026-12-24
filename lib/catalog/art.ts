/**
 * Inline-SVG "still-life" recipe drawn by <ProductArt> while a product has no
 * photography yet. Chosen deterministically from the product's category and
 * shade, so every product gets a fitting, stable illustration (zero requests).
 */

export type ArtShape = "dropper" | "jar" | "tube" | "perfume" | "lipstick" | "compact" | "pump";

export type ProductArtSpec = {
  shape: ArtShape;
  /** Main body colour of the product. */
  tint: string;
  /** Cap / closure colour. */
  cap: string;
  /** Background panel colour. */
  bg: string;
};

/** Leaf/top category path → bottle shape. First match wins. */
const SHAPES: [RegExp, ArtShape][] = [
  [/lips/, "lipstick"],
  [/^fragrance/, "perfume"],
  [/body\/mists/, "perfume"],
  [/serums|toners|eye-care/, "dropper"],
  [/face|cheeks|eyes|brushes/, "compact"],
  [/sun-care|hand-care|styling/, "tube"],
  [/cleansers|body-wash|shampoo|treatments/, "pump"],
  [/moisturisers|masks|body/, "jar"],
];

/** Soft, on-brand palettes: [tint, cap, background]. */
const PALETTES: [string, string, string][] = [
  ["#e7cfc1", "#c9a96e", "#efe4da"],
  ["#d98fa3", "#f4dbe2", "#f3e4e6"],
  ["#b7d3e3", "#f6f1ea", "#e6eef0"],
  ["#e9c46a", "#c9473a", "#f4ead3"],
  ["#cfe0d6", "#1a1715", "#e8efe9"],
  ["#e2c08d", "#1a1715", "#f1e8da"],
  ["#c98f7c", "#efe6dc", "#f2e5df"],
  ["#8fae8b", "#e9efe4", "#e7ede3"],
  ["#efe3d6", "#c9a96e", "#f3ece4"],
];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Lightens a hex colour towards ivory for the background panel. */
function panel(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number, t: number) => Math.round(c + (t - c) * 0.82);
  const [r, g, b] = [mix((n >> 16) & 255, 250), mix((n >> 8) & 255, 247), mix(n & 255, 242)];
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

export function artFor(p: { slug: string; categoryPath: string; shadeHex?: string | null }): ProductArtSpec {
  const shape = SHAPES.find(([re]) => re.test(p.categoryPath))?.[1] ?? "jar";
  const [tint, cap, bg] = PALETTES[hash(p.slug) % PALETTES.length];
  if (p.shadeHex && /^#[0-9a-f]{6}$/i.test(p.shadeHex)) {
    return { shape, tint: p.shadeHex, cap: shape === "lipstick" ? "#c9a96e" : cap, bg: panel(p.shadeHex) };
  }
  return { shape, tint, cap, bg };
}
