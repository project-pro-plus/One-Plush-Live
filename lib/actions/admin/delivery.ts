"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { guarded, parse, snapshot } from "@/lib/admin/action";
import { rupees, text } from "@/lib/admin/fields";
import type { AdminResult } from "@/lib/admin/types";
import { TAGS } from "@/lib/catalog/tags";
import { DeliveryZone } from "@/models/Commerce";
import { SL_DISTRICTS } from "@/models/_shared";

const zoneInput = z.strictObject({
  district: z.enum(SL_DISTRICTS),
  fee: rupees,
  eta: text(40).pipe(z.string().min(1, "Enter the delivery time")),
  express: z.boolean(),
  expressFee: rupees,
  expressEta: text(40),
  cod: z.boolean(),
  active: z.boolean(),
});
const zonesInput = z.array(zoneInput).min(1).max(SL_DISTRICTS.length);

/** One flat fee per district (standard), plus optional express. Applies to the next quote. */
export async function saveDeliveryZonesAction(input: unknown): Promise<AdminResult> {
  return guarded("settings:edit", async ({ log }) => {
    const rows = parse(zonesInput, input);
    const before = await DeliveryZone.find().lean();
    for (const r of rows)
      await DeliveryZone.updateOne(
        { district: r.district },
        {
          $set: {
            "standard.baseCents": r.fee,
            "standard.perExtraKgCents": 0,
            "standard.etaDays": r.eta,
            "express.available": r.express,
            "express.surchargeCents": r.expressFee,
            "express.etaDays": r.expressEta || undefined,
            codAvailable: r.cod,
            active: r.active,
          },
        },
        { runValidators: true },
      );
    updateTag(TAGS.delivery);
    await log(
      "delivery.update",
      { type: "delivery", label: `${rows.length} districts` },
      { before: snapshot(before), after: snapshot(rows) },
    );
    return { ok: true, message: "Delivery rates saved." };
  });
}
