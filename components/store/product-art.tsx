import { useId } from "react";
import { cn } from "cn";
import type { ArtShape, ProductArtSpec } from "@/lib/catalog/art";

/**
 * Inline-SVG product still-life used until real photography is uploaded.
 * Zero network requests, crisp at any size, and no Vercel image usage.
 * Purely decorative → aria-hidden (the card text names the product).
 */

/** Mixes a hex colour towards white (amt > 0) or black (amt < 0). */
function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) =>
    Math.round(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt)),
  );
  return `#${ch.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

type ShapeProps = { body: string; tint: string; cap: string; hl: string };

const shapes: Record<ArtShape, (p: ShapeProps) => React.ReactNode> = {
  dropper: ({ body, cap, hl }) => (
    <>
      <ellipse cx="100" cy="58" rx="13" ry="22" fill={cap} />
      <rect x="82" y="74" width="36" height="26" rx="3" fill={cap} />
      <rect x="88" y="98" width="24" height="12" fill={cap} opacity=".85" />
      <rect x="56" y="108" width="88" height="124" rx="16" fill={body} />
      <rect x="66" y="150" width="68" height="40" rx="2" fill="#fff" opacity=".28" />
      <rect x="64" y="116" width="8" height="104" rx="4" fill={hl} opacity=".55" />
    </>
  ),
  jar: ({ body, cap, hl }) => (
    <>
      <rect x="34" y="112" width="132" height="34" rx="6" fill={cap} />
      <rect x="40" y="144" width="120" height="88" rx="14" fill={body} />
      <rect x="54" y="170" width="92" height="30" rx="2" fill="#fff" opacity=".26" />
      <rect x="48" y="150" width="8" height="74" rx="4" fill={hl} opacity=".55" />
    </>
  ),
  tube: ({ body, tint, cap, hl }) => (
    <>
      <path d="M66 44h68l-9 148H75z" fill={body} />
      <rect x="66" y="38" width="68" height="10" rx="2" fill={shade(tint, -0.12)} />
      <rect x="74" y="190" width="52" height="42" rx="4" fill={cap} />
      <rect x="84" y="90" width="32" height="54" rx="2" fill="#fff" opacity=".26" />
      <path d="M74 52h7l-6 130h-4z" fill={hl} opacity=".55" />
    </>
  ),
  perfume: ({ body, tint, cap, hl }) => (
    <>
      <rect x="70" y="48" width="60" height="50" rx="4" fill={cap} />
      <rect x="88" y="96" width="24" height="16" fill={shade(tint, -0.25)} />
      <rect x="46" y="110" width="108" height="122" rx="8" fill={body} opacity=".92" />
      <rect x="58" y="122" width="84" height="98" rx="4" fill={shade(tint, 0.18)} opacity=".6" />
      <rect x="74" y="160" width="52" height="22" rx="1" fill="#fff" opacity=".35" />
      <rect x="54" y="118" width="7" height="104" rx="3.5" fill={hl} opacity=".6" />
    </>
  ),
  lipstick: ({ body, cap, hl }) => (
    <>
      <path d="M82 92V58l36-20v54z" fill={body} />
      <rect x="78" y="90" width="44" height="34" rx="2" fill={shade(cap, 0.25)} />
      <rect x="70" y="122" width="60" height="110" rx="4" fill={cap} />
      <rect x="76" y="128" width="7" height="98" rx="3.5" fill={hl} opacity=".5" />
    </>
  ),
  compact: ({ body, cap, hl }) => (
    <>
      <circle cx="100" cy="158" r="70" fill={cap} />
      <circle cx="100" cy="158" r="58" fill={body} />
      <circle cx="100" cy="158" r="58" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="1.5" />
      <path
        d="M62 128a52 52 0 0 1 40-26"
        stroke={hl}
        strokeOpacity=".7"
        strokeWidth="6"
        strokeLinecap="round"
        fill="none"
      />
    </>
  ),
  pump: ({ body, cap, hl }) => (
    <>
      <rect x="80" y="46" width="48" height="13" rx="3" fill={cap} />
      <rect x="122" y="49" width="16" height="6" rx="2" fill={cap} />
      <rect x="94" y="58" width="12" height="26" fill={cap} />
      <rect x="84" y="82" width="32" height="22" rx="3" fill={cap} />
      <rect x="58" y="102" width="84" height="130" rx="28" fill={body} />
      <rect x="70" y="150" width="60" height="40" rx="2" fill="#fff" opacity=".26" />
      <rect x="66" y="114" width="8" height="104" rx="4" fill={hl} opacity=".55" />
    </>
  ),
};

type Props = {
  art: ProductArtSpec;
  className?: string;
  /** Hide the background panel (e.g. when composing several products). */
  bare?: boolean;
};

export function ProductArt({ art, className, bare = false }: Props) {
  const id = useId().replace(/:/g, "");
  const bodyId = `b${id}`;
  return (
    <svg
      viewBox="0 0 200 260"
      aria-hidden="true"
      focusable="false"
      className={cn("block h-full w-full", className)}
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <linearGradient id={bodyId} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor={shade(art.tint, -0.12)} />
          <stop offset=".45" stopColor={art.tint} />
          <stop offset=".75" stopColor={shade(art.tint, 0.12)} />
          <stop offset="1" stopColor={shade(art.tint, -0.08)} />
        </linearGradient>
      </defs>
      {!bare && <rect width="200" height="260" fill={art.bg} />}
      <ellipse cx="100" cy="236" rx="70" ry="7" fill="#1a1715" opacity=".09" />
      {shapes[art.shape]({ body: `url(#${bodyId})`, tint: art.tint, cap: art.cap, hl: shade(art.tint, 0.55) })}
    </svg>
  );
}
