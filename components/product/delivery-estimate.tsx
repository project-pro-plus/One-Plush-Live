"use client";

import { useState } from "react";
import { Truck } from "lucide-react";
import { formatCents } from "@/lib/format";
import type { DeliveryZoneInfo } from "@/lib/catalog/types";

/** District picker → delivery fee and ETA (Pronto Lanka zones, editable in Admin → Delivery). */
export function DeliveryEstimate({
  zones,
  freeOverCents,
  preorder,
}: {
  zones: DeliveryZoneInfo[];
  freeOverCents: number;
  preorder: boolean;
}) {
  const [district, setDistrict] = useState("");
  const zone = zones.find((z) => z.district === district);
  if (!zones.length) return null;

  return (
    <div className="border border-line bg-ivory/60 p-5">
      <div className="flex items-center gap-3">
        <Truck className="size-5 shrink-0 stroke-[1.3]" aria-hidden="true" />
        <label htmlFor="district" className="text-sm">
          Delivery to
        </label>
        <select
          id="district"
          value={district}
          onChange={(e) => setDistrict(e.target.value)}
          className="h-10 min-w-0 flex-1 border border-line bg-white px-2 text-sm outline-none focus:border-ink"
        >
          <option value="">Choose your district</option>
          {zones.map((z) => (
            <option key={z.district} value={z.district}>
              {z.district}
            </option>
          ))}
        </select>
      </div>
      <div className="mt-3 text-sm text-taupe-strong" aria-live="polite">
        {zone ? (
          <p>
            <span className="text-ink">
              {zone.feeCents === 0 ? "Free delivery" : `${formatCents(zone.feeCents)} delivery`}
            </span>
            {zone.feeCents > 0 && ` · free on orders over ${formatCents(freeOverCents)}`}
            <br />
            {preorder ? `Then ${zone.etaDays} once your pre-order reaches us` : `Arrives in ${zone.etaDays}`}
            {zone.cod && " · Cash on delivery available"}
          </p>
        ) : (
          <p>Free island-wide delivery on orders over {formatCents(freeOverCents)}.</p>
        )}
      </div>
    </div>
  );
}
