import "server-only";
import { connectDb } from "@/lib/db/connect";
import { getSiteSettings } from "@/lib/config/site";
import { payHereConfig } from "@/lib/payments/payhere";
import { Setting } from "@/models/Content";

/** The settings that decide what a shopper pays and how. */
export type CheckoutSettings = {
  payhereEnabled: boolean;
  cod: { enabled: boolean; maxOrderCents: number | null; feeCents: number };
  bankTransfer: { enabled: boolean; instructions: string };
  giftWrap: { enabled: boolean; feeCents: number };
  /** 0 = no free delivery. */
  freeThresholdCents: number;
  preOrderEtaDays: number;
  tax: { vatPercent: number; pricesIncludeVat: boolean };
};

/**
 * Read straight from the database every time (one small document): a price rule
 * that was just changed must apply to the very next order, so this is not cached.
 */
export async function getCheckoutSettings(): Promise<CheckoutSettings> {
  await connectDb();
  const s = await Setting.findById("store").lean();
  const site = getSiteSettings();
  const instructions = s?.payments?.bankTransfer?.instructions?.trim() ?? "";
  return {
    // Without the merchant keys nobody could actually pay, so it stays hidden.
    payhereEnabled: !!s?.payments?.payhere?.enabled && !!payHereConfig(),
    cod: {
      enabled: s?.payments?.cod?.enabled ?? false,
      maxOrderCents: s?.payments?.cod?.maxOrderCents ?? null,
      feeCents: s?.payments?.cod?.feeCents ?? 0,
    },
    // Without account details nobody could actually pay, so it stays off.
    bankTransfer: { enabled: !!s?.payments?.bankTransfer?.enabled && !!instructions, instructions },
    giftWrap: { enabled: s?.giftWrap?.enabled ?? false, feeCents: s?.giftWrap?.feeCents ?? 0 },
    freeThresholdCents: s?.delivery?.freeThresholdCents ?? site.freeDeliveryThreshold * 100,
    preOrderEtaDays: s?.delivery?.preOrderEtaDays ?? site.preOrderEtaWorkingDays,
    tax: { vatPercent: s?.tax?.vatPercent ?? 0, pricesIncludeVat: s?.tax?.pricesIncludeVat ?? true },
  };
}
