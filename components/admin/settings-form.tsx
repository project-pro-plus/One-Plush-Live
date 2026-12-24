"use client";

import { useState } from "react";
import { Btn, Check, Input, Notice, Select, TextArea, useAdminAction } from "@/components/admin/form";
import { ImageField } from "@/components/admin/image-field";
import { Panel } from "@/components/admin/ui";
import { saveSettingsAction } from "@/lib/actions/admin/settings";
import type { MediaAsset } from "@/lib/media/url";

type Str<T> = {
  [K in keyof T]: T[K] extends boolean ? boolean : T[K] extends MediaAsset | null ? MediaAsset | null : string;
};
export type SettingsValue = {
  store: Str<{
    name: "";
    email: "";
    phoneDisplay: "";
    phoneE164: "";
    whatsapp: "";
    address: "";
    mapUrl: "";
    hours: "";
    instagram: "";
    facebook: "";
    tiktok: "";
    youtube: "";
  }>;
  branding: { heritageShort: string; heritageLong: string };
  payments: {
    payhereEnabled: boolean;
    codEnabled: boolean;
    codMax: string;
    codFee: string;
    bankEnabled: boolean;
    bankInstructions: string;
  };
  giftWrap: { enabled: boolean; fee: string };
  delivery: {
    freeThreshold: string;
    readyToDispatchDays: string;
    preOrderEtaDays: string;
    trackingUrlTemplate: string;
    pickupAddress: string;
    accountNo: string;
  };
  tax: { vatPercent: string; pricesIncludeVat: boolean; vatNumber: string };
  invoice: { printerWidth: "80mm" | "100mm" | "a4"; footerText: string; returnPolicyLine: string };
  seo: { defaultTitle: string; defaultDescription: string; ogImage: MediaAsset | null };
};

export function SettingsForm({ initial, payhereKeys }: { initial: SettingsValue; payhereKeys: boolean }) {
  const [v, setV] = useState(initial);
  const save = useAdminAction((x: SettingsValue) => saveSettingsAction(x));
  const f = save.fieldError;
  function set<G extends keyof SettingsValue, K extends keyof SettingsValue[G]>(g: G, k: K, val: SettingsValue[G][K]) {
    setV((p) => ({ ...p, [g]: { ...p[g], [k]: val } }));
  }
  const s = v.store;
  return (
    <div className="space-y-6">
      <Notice result={save.result} />
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Store" description="Shown in the header, footer, contact page, emails and invoices.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Store name" value={s.name} onChange={(e) => set("store", "name", e.target.value)} />
            <Input
              label="Email"
              value={s.email}
              error={f("store.email")}
              onChange={(e) => set("store", "email", e.target.value)}
            />
            <Input
              label="Phone (as shown)"
              value={s.phoneDisplay}
              placeholder="077 757 7576"
              onChange={(e) => set("store", "phoneDisplay", e.target.value)}
            />
            <Input
              label="Phone for links"
              value={s.phoneE164}
              error={f("store.phoneE164")}
              placeholder="+94777577576"
              onChange={(e) => set("store", "phoneE164", e.target.value)}
            />
            <Input
              label="WhatsApp number"
              value={s.whatsapp}
              error={f("store.whatsapp")}
              placeholder="94777577576"
              hint="Country code and number, no spaces."
              onChange={(e) => set("store", "whatsapp", e.target.value)}
              className="sm:col-span-2"
            />
            <TextArea
              label="Address"
              rows={2}
              value={s.address}
              onChange={(e) => set("store", "address", e.target.value)}
              className="sm:col-span-2"
            />
            <Input
              label="Google Maps link"
              value={s.mapUrl}
              error={f("store.mapUrl")}
              onChange={(e) => set("store", "mapUrl", e.target.value)}
            />
            <Input label="Opening hours" value={s.hours} onChange={(e) => set("store", "hours", e.target.value)} />
            <Input
              label="Instagram"
              value={s.instagram}
              error={f("store.instagram")}
              onChange={(e) => set("store", "instagram", e.target.value)}
            />
            <Input
              label="Facebook"
              value={s.facebook}
              error={f("store.facebook")}
              onChange={(e) => set("store", "facebook", e.target.value)}
            />
            <Input
              label="TikTok"
              value={s.tiktok}
              error={f("store.tiktok")}
              onChange={(e) => set("store", "tiktok", e.target.value)}
            />
            <Input
              label="YouTube"
              value={s.youtube}
              error={f("store.youtube")}
              onChange={(e) => set("store", "youtube", e.target.value)}
            />
          </div>
        </Panel>

        <Panel title="Heritage text" description="Footer and About page only.">
          <div className="space-y-4">
            <TextArea
              label="Short (footer)"
              rows={2}
              value={v.branding.heritageShort}
              onChange={(e) => set("branding", "heritageShort", e.target.value)}
            />
            <TextArea
              label="Long (About page)"
              rows={6}
              value={v.branding.heritageLong}
              onChange={(e) => set("branding", "heritageLong", e.target.value)}
            />
          </div>
        </Panel>

        <Panel title="Payments">
          <div className="space-y-4">
            <Check
              label="PayHere (cards, online banking, wallets)"
              checked={v.payments.payhereEnabled}
              onChange={(e) => set("payments", "payhereEnabled", e.target.checked)}
            />
            {!payhereKeys && (
              <p className="text-xs text-danger">
                PayHere stays hidden at checkout until the merchant keys are set on the server.
              </p>
            )}
            <Check
              label="Cash on delivery"
              checked={v.payments.codEnabled}
              onChange={(e) => set("payments", "codEnabled", e.target.checked)}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="COD fee (Rs.)"
                inputMode="decimal"
                value={v.payments.codFee}
                error={f("payments.codFee")}
                onChange={(e) => set("payments", "codFee", e.target.value)}
              />
              <Input
                label="COD up to (Rs., optional)"
                inputMode="decimal"
                value={v.payments.codMax}
                error={f("payments.codMax")}
                onChange={(e) => set("payments", "codMax", e.target.value)}
              />
            </div>
            <Check
              label="Bank transfer"
              checked={v.payments.bankEnabled}
              onChange={(e) => set("payments", "bankEnabled", e.target.checked)}
            />
            <TextArea
              label="Bank details shown to the customer"
              rows={4}
              value={v.payments.bankInstructions}
              placeholder={"Bank: …\nAccount name: …\nAccount number: …\nBranch: …"}
              hint="Bank transfer stays hidden at checkout until these are filled in."
              onChange={(e) => set("payments", "bankInstructions", e.target.value)}
            />
          </div>
        </Panel>

        <Panel title="Delivery & courier" description="Rates per district are under Delivery rates.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Free delivery from (Rs., blank = never)"
              inputMode="decimal"
              value={v.delivery.freeThreshold}
              error={f("delivery.freeThreshold")}
              onChange={(e) => set("delivery", "freeThreshold", e.target.value)}
            />
            <Input
              label="Ready to dispatch in"
              value={v.delivery.readyToDispatchDays}
              placeholder="1–3 working days"
              onChange={(e) => set("delivery", "readyToDispatchDays", e.target.value)}
            />
            <Input
              label="Pre-orders arrive in (working days)"
              type="number"
              min={1}
              value={v.delivery.preOrderEtaDays}
              error={f("delivery.preOrderEtaDays")}
              onChange={(e) => set("delivery", "preOrderEtaDays", e.target.value)}
            />
            <Input
              label="Pronto Lanka account no."
              value={v.delivery.accountNo}
              onChange={(e) => set("delivery", "accountNo", e.target.value)}
            />
            <Input
              label="Tracking link"
              value={v.delivery.trackingUrlTemplate}
              error={f("delivery.trackingUrlTemplate")}
              placeholder="https://…?waybill={waybill}"
              hint="{waybill} is replaced by the tracking number in emails and the order page."
              onChange={(e) => set("delivery", "trackingUrlTemplate", e.target.value)}
              className="sm:col-span-2"
            />
            <TextArea
              label="Pickup address (for the courier sheet and labels)"
              rows={2}
              value={v.delivery.pickupAddress}
              onChange={(e) => set("delivery", "pickupAddress", e.target.value)}
              className="sm:col-span-2"
            />
            <Check
              label="Offer gift wrapping"
              checked={v.giftWrap.enabled}
              onChange={(e) => set("giftWrap", "enabled", e.target.checked)}
            />
            <Input
              label="Gift wrap price (Rs.)"
              inputMode="decimal"
              value={v.giftWrap.fee}
              error={f("giftWrap.fee")}
              onChange={(e) => set("giftWrap", "fee", e.target.value)}
            />
          </div>
        </Panel>

        <Panel title="Invoices & tax">
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Printer paper"
              value={v.invoice.printerWidth}
              onChange={(e) =>
                set("invoice", "printerWidth", e.target.value as SettingsValue["invoice"]["printerWidth"])
              }
            >
              <option value="80mm">80 mm thermal roll</option>
              <option value="100mm">100 mm label printer</option>
              <option value="a4">A4</option>
            </Select>
            <Input
              label="VAT number (blank if not registered)"
              value={v.tax.vatNumber}
              onChange={(e) => set("tax", "vatNumber", e.target.value)}
            />
            <Input
              label="VAT %"
              inputMode="decimal"
              value={v.tax.vatPercent}
              error={f("tax.vatPercent")}
              onChange={(e) => set("tax", "vatPercent", e.target.value)}
            />
            <Check
              className="self-end pb-2"
              label="Prices include VAT"
              checked={v.tax.pricesIncludeVat}
              onChange={(e) => set("tax", "pricesIncludeVat", e.target.checked)}
            />
            <Input
              label="Thank-you line"
              value={v.invoice.footerText}
              onChange={(e) => set("invoice", "footerText", e.target.value)}
              className="sm:col-span-2"
            />
            <Input
              label="Returns line"
              value={v.invoice.returnPolicyLine}
              onChange={(e) => set("invoice", "returnPolicyLine", e.target.value)}
              className="sm:col-span-2"
            />
          </div>
        </Panel>

        <Panel title="Search & sharing" description="Used where a page has no title, description or image of its own.">
          <div className="space-y-4">
            <Input
              label="Default title"
              maxLength={70}
              value={v.seo.defaultTitle}
              onChange={(e) => set("seo", "defaultTitle", e.target.value)}
            />
            <TextArea
              label="Default description"
              rows={3}
              maxLength={170}
              value={v.seo.defaultDescription}
              onChange={(e) => set("seo", "defaultDescription", e.target.value)}
            />
            <ImageField
              label="Sharing image — 1200 × 630 px"
              slot="og-image"
              value={v.seo.ogImage}
              onChange={(img) => set("seo", "ogImage", img)}
            />
          </div>
        </Panel>
      </div>
      <div className="sticky bottom-0 z-10 -mx-5 flex justify-end border-t border-line bg-cream/95 px-5 py-3 backdrop-blur sm:-mx-8 sm:px-8">
        <Btn pending={save.pending} onClick={() => save.run(v)}>
          Save settings
        </Btn>
      </div>
    </div>
  );
}
