import { Suspense } from "react";
import { SettingsForm } from "@/components/admin/settings-form";
import { PageHeader, PageLoading } from "@/components/admin/ui";
import { img, openPage } from "@/lib/admin/load";
import { getSiteSettings } from "@/lib/config/site";
import { payHereConfig } from "@/lib/payments/payhere";
import { Setting } from "@/models/Content";

export const metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Content />
    </Suspense>
  );
}

const rs = (c: number | null | undefined) => (c == null ? "" : String(c / 100));

async function Content() {
  await openPage("settings:edit");
  const s = (await Setting.findById("store").lean()) ?? null;
  const d = getSiteSettings();
  return (
    <>
      <PageHeader title="Settings" description="Blank fields use the built-in defaults." />
      <SettingsForm
        payhereKeys={!!payHereConfig()}
        initial={{
          store: {
            name: s?.store?.name ?? d.name,
            email: s?.store?.email ?? d.email,
            phoneDisplay: s?.store?.phoneDisplay ?? d.phone.display,
            phoneE164: s?.store?.phoneE164 ?? d.phone.e164,
            whatsapp: s?.store?.whatsapp ?? d.phone.whatsapp,
            address: s?.store?.address ?? "",
            mapUrl: s?.store?.mapUrl ?? d.location.mapUrl,
            hours: s?.store?.hours ?? d.location.hours,
            instagram: s?.store?.social?.instagram ?? "",
            facebook: s?.store?.social?.facebook ?? "",
            tiktok: s?.store?.social?.tiktok ?? "",
            youtube: s?.store?.social?.youtube ?? "",
          },
          branding: { heritageShort: s?.branding?.heritageShort ?? "", heritageLong: s?.branding?.heritageLong ?? "" },
          payments: {
            payhereEnabled: s?.payments?.payhere?.enabled ?? true,
            codEnabled: s?.payments?.cod?.enabled ?? false,
            codMax: rs(s?.payments?.cod?.maxOrderCents),
            codFee: rs(s?.payments?.cod?.feeCents ?? 0),
            bankEnabled: s?.payments?.bankTransfer?.enabled ?? false,
            bankInstructions: s?.payments?.bankTransfer?.instructions ?? "",
          },
          giftWrap: { enabled: s?.giftWrap?.enabled ?? false, fee: rs(s?.giftWrap?.feeCents ?? 0) },
          delivery: {
            freeThreshold:
              s?.delivery?.freeThresholdCents != null
                ? rs(s.delivery.freeThresholdCents)
                : String(d.freeDeliveryThreshold),
            readyToDispatchDays: s?.delivery?.readyToDispatchDays ?? d.readyToDispatchDays,
            preOrderEtaDays: String(s?.delivery?.preOrderEtaDays ?? d.preOrderEtaWorkingDays),
            trackingUrlTemplate: s?.delivery?.trackingUrlTemplate ?? "",
            pickupAddress: s?.delivery?.pickupAddress ?? "",
            accountNo: s?.delivery?.accountNo ?? "",
          },
          tax: {
            vatPercent: String(s?.tax?.vatPercent ?? 0),
            pricesIncludeVat: s?.tax?.pricesIncludeVat ?? true,
            vatNumber: s?.tax?.vatNumber ?? "",
          },
          invoice: {
            printerWidth: s?.invoice?.printerWidth ?? "80mm",
            footerText: s?.invoice?.footerText ?? "",
            returnPolicyLine: s?.invoice?.returnPolicyLine ?? "",
          },
          seo: {
            defaultTitle: s?.seo?.defaultTitle ?? "",
            defaultDescription: s?.seo?.defaultDescription ?? "",
            ogImage: img(s?.seo?.ogImage),
          },
        }}
      />
    </>
  );
}
