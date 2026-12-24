import "server-only";
import { Document, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import QRCode from "qrcode";
import { readFileSync } from "node:fs";
import path from "node:path";
import { loadPrintJob, type PrintOrder, type PrintStore } from "@/lib/admin/print";
import { formatCents } from "@/lib/format";

/**
 * A4 PDF invoice (Section 7.6) for staff and for customers' own orders. Built from
 * the same data as the printed bill, so both always agree.
 */
const s = StyleSheet.create({
  page: { padding: 40, fontSize: 10, fontFamily: "Helvetica", color: "#1a1714" },
  row: { flexDirection: "row", justifyContent: "space-between" },
  muted: { color: "#6b6259" },
  h1: { fontSize: 20, fontFamily: "Helvetica-Bold", letterSpacing: 1 },
  label: { fontSize: 8, color: "#6b6259", textTransform: "uppercase", letterSpacing: 1, marginBottom: 3 },
  rule: { borderBottomWidth: 1, borderBottomColor: "#d9d1c5", marginVertical: 12 },
  th: {
    fontSize: 8,
    color: "#6b6259",
    textTransform: "uppercase",
    letterSpacing: 1,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: "#1a1714",
  },
  td: { paddingVertical: 6, borderBottomWidth: 0.5, borderBottomColor: "#e6dfd4" },
  bold: { fontFamily: "Helvetica-Bold" },
  badge: {
    borderWidth: 1.5,
    borderColor: "#1a1714",
    paddingVertical: 4,
    paddingHorizontal: 10,
    fontFamily: "Helvetica-Bold",
    fontSize: 11,
  },
});

const money = (c: number) => formatCents(c);
const date = (d: Date) => new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "Asia/Colombo" }).format(d);
let logo: { data: Buffer; format: "png" } | null = null;
const LOGO = () =>
  (logo ??= { data: readFileSync(path.join(process.cwd(), "public/brand/oneplush-logo-mono.png")), format: "png" });

function InvoiceDoc({ o, store, qr }: { o: PrintOrder; store: PrintStore; qr: string }) {
  const p = o.pricing;
  const totals: [string, string][] = [
    ["Subtotal", money(p.subtotalCents)],
    ...o.discounts.map((d) => [d.label, `- ${money(d.amountCents)}`] as [string, string]),
    ["Delivery", p.deliveryCents ? money(p.deliveryCents) : "Free"],
    ...(p.codFeeCents ? ([["Cash on delivery fee", money(p.codFeeCents)]] as [string, string][]) : []),
    ...(p.giftWrapCents ? ([["Gift wrap", money(p.giftWrapCents)]] as [string, string][]) : []),
    ...(p.taxCents ? ([["VAT included", money(p.taxCents)]] as [string, string][]) : []),
  ];
  return (
    <Document
      title={`Invoice ${o.invoiceNumber ?? o.orderNumber}`}
      author={store.name}
      creator={store.name}
      producer={store.name}
    >
      <Page size="A4" style={s.page}>
        <View style={s.row}>
          <View>
            {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt */}
            <Image src={LOGO()} style={{ width: 150, marginBottom: 8 }} />
            {store.address && <Text style={s.muted}>{store.address}</Text>}
            <Text style={s.muted}>
              {store.phone} · {store.email} · {store.website}
            </Text>
            {store.vatNumber && <Text style={s.muted}>VAT No. {store.vatNumber}</Text>}
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={s.h1}>INVOICE</Text>
            <Text style={{ marginTop: 6 }}>{o.invoiceNumber ?? "—"}</Text>
            <Text style={s.muted}>Order {o.orderNumber}</Text>
            <Text style={s.muted}>{date(o.placedAt)}</Text>
            <Text style={[s.badge, { marginTop: 8 }]}>
              {o.paid ? "PAID" : o.collectCents ? `COD ${money(o.collectCents)}` : "NOT PAID"}
            </Text>
          </View>
        </View>
        <View style={s.rule} />
        <View style={s.row}>
          <View style={{ width: "48%" }}>
            <Text style={s.label}>Bill to</Text>
            <Text style={s.bold}>{o.customer.name}</Text>
            <Text>{o.customer.email}</Text>
            <Text>{o.customer.phone}</Text>
          </View>
          <View style={{ width: "48%" }}>
            <Text style={s.label}>Deliver to</Text>
            {o.address.map((l) => (
              <Text key={l}>{l}</Text>
            ))}
          </View>
        </View>
        <View style={{ marginTop: 20 }}>
          <View style={[s.row, s.th]}>
            <Text style={{ width: "40%" }}>Item</Text>
            <Text style={{ width: "16%" }}>SKU</Text>
            <Text style={{ width: "8%", textAlign: "right" }}>Qty</Text>
            <Text style={{ width: "18%", textAlign: "right" }}>Price</Text>
            <Text style={{ width: "18%", textAlign: "right" }}>Total</Text>
          </View>
          {o.items.map((i) => (
            <View key={i.sku + i.gift} style={[s.row, s.td]} wrap={false}>
              <View style={{ width: "40%" }}>
                <Text>
                  {i.title}
                  {i.gift ? " (gift)" : ""}
                </Text>
                <Text style={s.muted}>
                  {[i.brand, i.variant, i.preorder ? "Pre-order" : null].filter(Boolean).join(" · ")}
                </Text>
              </View>
              <Text style={{ width: "16%" }}>{i.sku}</Text>
              <Text style={{ width: "8%", textAlign: "right" }}>{i.qty}</Text>
              <Text style={{ width: "18%", textAlign: "right" }}>{money(i.unitCents)}</Text>
              <Text style={{ width: "18%", textAlign: "right" }}>{money(i.lineCents)}</Text>
            </View>
          ))}
        </View>
        <View style={{ marginTop: 12, marginLeft: "auto", width: "45%" }}>
          {totals.map(([k, v]) => (
            <View key={k} style={[s.row, { paddingVertical: 2 }]}>
              <Text style={s.muted}>{k}</Text>
              <Text>{v}</Text>
            </View>
          ))}
          <View style={[s.row, { borderTopWidth: 1.5, borderTopColor: "#1a1714", marginTop: 6, paddingTop: 6 }]}>
            <Text style={s.bold}>Total (LKR)</Text>
            <Text style={s.bold}>{money(p.totalCents)}</Text>
          </View>
        </View>
        <View style={s.rule} />
        <View style={s.row}>
          <View style={{ width: "70%" }}>
            <Text style={s.label}>Payment</Text>
            <Text>{o.paymentLabel}</Text>
            <Text style={[s.label, { marginTop: 10 }]}>Delivery</Text>
            <Text>
              {o.courier}
              {o.waybill ? ` · Tracking ${o.waybill}` : ""}
            </Text>
            <Text style={{ marginTop: 14 }}>{store.footer}</Text>
            <Text style={s.muted}>{store.returnLine}</Text>
          </View>
          {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt */}
          <Image src={qr} style={{ width: 70, height: 70 }} />
        </View>
      </Page>
    </Document>
  );
}

/** null when the order doesn't exist. */
export async function invoicePdf(orderId: string): Promise<{ file: Buffer; name: string } | null> {
  const { orders, store } = await loadPrintJob({ ids: [orderId], kind: "invoice" });
  const o = orders[0];
  if (!o) return null;
  const qr = await QRCode.toDataURL(`https://${store.website}/track?order=${encodeURIComponent(o.orderNumber)}`, {
    margin: 0,
    width: 280,
  });
  const file = await renderToBuffer(<InvoiceDoc o={o} store={store} qr={qr} />);
  return { file, name: `${o.invoiceNumber ?? o.orderNumber}.pdf` };
}
