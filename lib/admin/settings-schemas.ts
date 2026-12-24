import { z } from "zod";
import { int, mediaAsset, optionalRupees, rupees, text } from "@/lib/admin/fields";

const https = (max: number) =>
  text(max).refine((v) => v === "" || /^https:\/\/[^\s]+$/.test(v), "Use an https:// link");

/** Admin → Settings (client-safe; checked again on the server). */
export const settingsInput = z.strictObject({
  store: z.strictObject({
    name: text(80),
    email: text(254).refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Enter a valid email"),
    phoneDisplay: text(30),
    phoneE164: text(20).refine((v) => v === "" || /^\+94\d{9}$/.test(v), "Use +94 and 9 digits, e.g. +94777577576"),
    whatsapp: text(20)
      .transform((v) => v.replace(/\D/g, ""))
      .refine((v) => v === "" || /^94\d{9}$/.test(v), "Use 94 and 9 digits, e.g. 94777577576"),
    address: text(300),
    mapUrl: https(300),
    hours: text(120),
    instagram: https(200),
    facebook: https(200),
    tiktok: https(200),
    youtube: https(200),
  }),
  branding: z.strictObject({ heritageShort: text(200), heritageLong: text(2000) }),
  payments: z.strictObject({
    payhereEnabled: z.boolean(),
    codEnabled: z.boolean(),
    codMax: optionalRupees,
    codFee: rupees,
    bankEnabled: z.boolean(),
    bankInstructions: text(2000),
  }),
  giftWrap: z.strictObject({ enabled: z.boolean(), fee: rupees }),
  delivery: z.strictObject({
    freeThreshold: optionalRupees,
    readyToDispatchDays: text(40),
    preOrderEtaDays: int(1, 120),
    trackingUrlTemplate: text(300).refine(
      (v) => v === "" || (/^https:\/\/[^\s]+$/.test(v) && v.includes("{waybill}")),
      "Use an https:// link containing {waybill}",
    ),
    pickupAddress: text(300),
    accountNo: text(60),
  }),
  tax: z.strictObject({
    vatPercent: z.coerce.number().min(0).max(50),
    pricesIncludeVat: z.boolean(),
    vatNumber: text(40),
  }),
  invoice: z.strictObject({
    printerWidth: z.enum(["80mm", "100mm", "a4"]),
    footerText: text(300),
    returnPolicyLine: text(200),
  }),
  seo: z.strictObject({ defaultTitle: text(70), defaultDescription: text(170), ogImage: mediaAsset.nullable() }),
});
export type SettingsInput = z.input<typeof settingsInput>;
