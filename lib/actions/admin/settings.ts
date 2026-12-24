"use server";

import { updateTag } from "next/cache";
import { guarded, parse, snapshot } from "@/lib/admin/action";
import { toImageRef } from "@/lib/admin/fields";
import { settingsInput } from "@/lib/admin/settings-schemas";
import type { AdminResult } from "@/lib/admin/types";
import { TAGS } from "@/lib/catalog/tags";
import { Setting } from "@/models/Content";

const blank = (v: string) => v || undefined;

/** Saves Settings. Checkout reads them fresh, so a change applies to the very next order. */
export async function saveSettingsAction(input: unknown): Promise<AdminResult> {
  return guarded("settings:edit", async ({ log }) => {
    const d = parse(settingsInput, input);
    const s = d.store;
    const set = {
      "store.name": blank(s.name),
      "store.email": blank(s.email),
      "store.phoneDisplay": blank(s.phoneDisplay),
      "store.phoneE164": blank(s.phoneE164),
      "store.whatsapp": blank(s.whatsapp),
      "store.address": blank(s.address),
      "store.mapUrl": blank(s.mapUrl),
      "store.hours": blank(s.hours),
      "store.social": {
        instagram: blank(s.instagram),
        facebook: blank(s.facebook),
        tiktok: blank(s.tiktok),
        youtube: blank(s.youtube),
      },
      "branding.heritageShort": blank(d.branding.heritageShort),
      "branding.heritageLong": blank(d.branding.heritageLong),
      "payments.payhere.enabled": d.payments.payhereEnabled,
      "payments.cod.enabled": d.payments.codEnabled,
      "payments.cod.maxOrderCents": d.payments.codMax ?? undefined,
      "payments.cod.feeCents": d.payments.codFee,
      "payments.bankTransfer.enabled": d.payments.bankEnabled,
      "payments.bankTransfer.instructions": blank(d.payments.bankInstructions),
      "giftWrap.enabled": d.giftWrap.enabled,
      "giftWrap.feeCents": d.giftWrap.fee,
      "delivery.freeThresholdCents": d.delivery.freeThreshold ?? undefined,
      "delivery.readyToDispatchDays": blank(d.delivery.readyToDispatchDays),
      "delivery.preOrderEtaDays": d.delivery.preOrderEtaDays,
      "delivery.trackingUrlTemplate": blank(d.delivery.trackingUrlTemplate),
      "delivery.pickupAddress": blank(d.delivery.pickupAddress),
      "delivery.accountNo": blank(d.delivery.accountNo),
      "tax.vatPercent": d.tax.vatPercent,
      "tax.pricesIncludeVat": d.tax.pricesIncludeVat,
      "tax.vatNumber": blank(d.tax.vatNumber),
      "invoice.printerWidth": d.invoice.printerWidth,
      "invoice.footerText": blank(d.invoice.footerText),
      "invoice.returnPolicyLine": blank(d.invoice.returnPolicyLine),
      "seo.defaultTitle": blank(d.seo.defaultTitle),
      "seo.defaultDescription": blank(d.seo.defaultDescription),
      "seo.ogImage": toImageRef(d.seo.ogImage),
    };
    const $set = Object.fromEntries(Object.entries(set).filter(([, v]) => v !== undefined));
    const $unset = Object.fromEntries(
      Object.entries(set)
        .filter(([, v]) => v === undefined)
        .map(([k]) => [k, 1]),
    );
    const before = await Setting.findById("store").select("-menus -homeSections -announcements").lean();
    await Setting.updateOne(
      { _id: "store" },
      { $set, ...(Object.keys($unset).length ? { $unset } : {}) },
      { upsert: true, runValidators: true },
    );
    updateTag(TAGS.settings);
    await log(
      "settings.update",
      { type: "setting", id: "store", label: "Settings" },
      { before: snapshot(before), after: snapshot($set) },
    );
    return { ok: true, message: "Settings saved. Checkout uses them from the next order." };
  });
}
