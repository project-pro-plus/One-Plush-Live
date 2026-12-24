import Image from "next/image";
import { Barcode } from "@/components/print/barcode";
import { formatCents } from "@/lib/format";
import type { PrintOrder, PrintStore, PrintWidth } from "@/lib/admin/print";
import logoMono from "@/public/brand/oneplush-logo-mono.png";

/**
 * Print layouts (Section 7.6): black only, no backgrounds, sized for 80 mm and 100 mm
 * thermal rolls or A4. Each sheet ends with a page break so the printer cuts between bills.
 */

const dateTime = (d: Date) =>
  new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Colombo",
  }).format(d);

/** @page rules and the sheet sizes for the chosen paper. */
export function PrintStyles({ width }: { width: PrintWidth }) {
  const page = width === "a4" ? "size: A4; margin: 12mm;" : `size: ${width} auto; margin: 0;`;
  const sheet = width === "a4" ? "186mm" : width === "100mm" ? "92mm" : "72mm";
  const css = `
@page { ${page} }
.sheet { width: ${sheet}; margin: 16px auto; padding: ${width === "a4" ? "0" : "4mm"}; background: #fff; color: #000;
  font: ${width === "a4" ? "12px/1.45 system-ui, sans-serif" : "11.5px/1.4 ui-monospace, 'Cascadia Mono', Consolas, monospace"};
  box-sizing: content-box; outline: 1px solid #e5ded3; }
.sheet * { color: #000 !important; border-color: #000 !important; }
.sheet h2 { font-family: inherit; font-size: 1.05em; font-weight: 700; letter-spacing: .04em; margin: 0; text-transform: uppercase; }
.sheet .big { font-size: ${width === "a4" ? "18px" : "16px"}; font-weight: 800; }
.sheet .rule { border-top: 1px dashed #000; margin: 6px 0; }
.sheet .solid { border-top: 1.5px solid #000; margin: 6px 0; }
.sheet table { width: 100%; border-collapse: collapse; }
.sheet td, .sheet th { padding: 2px 0; vertical-align: top; text-align: left; font-weight: 400; }
.sheet .r { text-align: right; white-space: nowrap; padding-left: 6px; }
.sheet .muted { font-size: .9em; }
.sheet .box { border: 2px solid #000; padding: 6px; text-align: center; margin: 6px 0; }
.sheet .qr svg { width: ${width === "a4" ? "28mm" : "24mm"}; height: auto; display: block; }
.sheet .barcode { max-width: 100%; height: auto; display: block; margin: 0 auto; }
.sheet .logo { width: ${width === "a4" ? "46mm" : "38mm"}; height: auto; margin: 0 auto 4px; filter: grayscale(1) contrast(2); }
.sheet .check { display: inline-block; width: 11px; height: 11px; border: 1.5px solid #000; margin-right: 6px; vertical-align: -1px; }
@media print {
  html, body { background: #fff !important; }
  .no-print { display: none !important; }
  .sheet { margin: 0 auto; outline: none; }
  .sheet:not(:last-child) { break-after: page; }
}`;
  return <style>{css}</style>;
}

function Header({ store }: { store: PrintStore }) {
  return (
    <div style={{ textAlign: "center" }}>
      <Image src={logoMono} alt="ONE PLUSH" className="logo" unoptimized priority />
      {store.address && <div className="muted">{store.address}</div>}
      <div className="muted">
        {store.phone} · {store.email}
      </div>
      <div className="muted">{store.website}</div>
      {store.vatNumber && <div className="muted">VAT No. {store.vatNumber}</div>}
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <tr style={strong ? { fontWeight: 800 } : undefined}>
      <td>{label}</td>
      <td className="r">{value}</td>
    </tr>
  );
}

export function InvoiceSheet({ o, store, width }: { o: PrintOrder; store: PrintStore; width: PrintWidth }) {
  const p = o.pricing;
  return (
    <article className="sheet" aria-label={`Invoice ${o.invoiceNumber ?? o.orderNumber}`}>
      <Header store={store} />
      <div className="solid" />
      <h2 style={{ textAlign: "center" }}>{store.vatNumber ? "Tax invoice" : "Invoice"}</h2>
      <table>
        <tbody>
          <Row label="Invoice" value={o.invoiceNumber ?? "—"} />
          <Row label="Order" value={o.orderNumber} />
          <Row label="Date" value={dateTime(o.placedAt)} />
          <Row label="Payment" value={o.paymentLabel} />
        </tbody>
      </table>
      <div className="box">
        {o.paid ? (
          <span className="big">PAID</span>
        ) : o.collectCents ? (
          <>
            <div>CASH ON DELIVERY — COLLECT</div>
            <div className="big">{formatCents(o.collectCents)}</div>
          </>
        ) : (
          <span className="big">NOT PAID</span>
        )}
      </div>
      <div className="rule" />
      <div>
        <strong>Deliver to</strong>
        {o.address.map((l) => (
          <div key={l}>{l}</div>
        ))}
        <div>Tel: {o.customer.phone}</div>
      </div>
      <div className="rule" />
      <table>
        <thead>
          <tr>
            <th>Item</th>
            <th className="r">Total</th>
          </tr>
        </thead>
        <tbody>
          {o.items.map((i) => (
            <tr key={i.sku + i.gift}>
              <td>
                {i.brand && <span className="muted">{i.brand} </span>}
                {i.title}
                {i.variant && <span> · {i.variant}</span>}
                {i.preorder && <span> (pre-order)</span>}
                {i.gift && <span> (gift)</span>}
                <div className="muted">
                  {i.qty} × {formatCents(i.unitCents)}
                  {width !== "80mm" && <> · {i.sku}</>}
                </div>
              </td>
              <td className="r">{formatCents(i.lineCents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="rule" />
      <table>
        <tbody>
          <Row label="Subtotal" value={formatCents(p.subtotalCents)} />
          {o.discounts.map((d) => (
            <Row key={d.label} label={d.label} value={`− ${formatCents(d.amountCents)}`} />
          ))}
          {!o.discounts.length && p.discountCents > 0 && (
            <Row label="Discount" value={`− ${formatCents(p.discountCents)}`} />
          )}
          <Row label="Delivery" value={p.deliveryCents ? formatCents(p.deliveryCents) : "Free"} />
          {p.codFeeCents > 0 && <Row label="Cash on delivery fee" value={formatCents(p.codFeeCents)} />}
          {p.giftWrapCents > 0 && <Row label="Gift wrap" value={formatCents(p.giftWrapCents)} />}
          {p.taxCents > 0 && <Row label="VAT included" value={formatCents(p.taxCents)} />}
        </tbody>
      </table>
      <div className="solid" />
      <table>
        <tbody>
          <Row label="GRAND TOTAL" value={formatCents(p.totalCents)} strong />
        </tbody>
      </table>
      <div className="rule" />
      <div>
        Courier: {o.courier}
        {o.waybill ? ` · Tracking ${o.waybill}` : ""}
      </div>
      {o.giftMessage && <div className="muted">Gift note: “{o.giftMessage}”</div>}
      <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 8 }}>
        <div className="qr" dangerouslySetInnerHTML={{ __html: o.qrSvg }} />
        <div className="muted">Scan to track your order at {store.website}/track</div>
      </div>
      <div style={{ marginTop: 8 }}>
        <Barcode value={o.orderNumber} bar={width === "80mm" ? 1.1 : 1.4} />
      </div>
      <div className="rule" />
      <p style={{ textAlign: "center", margin: "4px 0" }}>{store.footer}</p>
      <p className="muted" style={{ textAlign: "center", margin: 0 }}>
        {store.returnLine}
      </p>
    </article>
  );
}

export function PackingSheet({ o, width }: { o: PrintOrder; width: PrintWidth }) {
  return (
    <article className="sheet" aria-label={`Packing slip ${o.orderNumber}`}>
      <h2>Packing slip</h2>
      <div className="big">{o.orderNumber}</div>
      <div className="muted">{dateTime(o.placedAt)}</div>
      <div className="rule" />
      <div>{o.customer.name}</div>
      <div className="muted">
        {o.district} · {o.customer.phone}
      </div>
      <div className="rule" />
      <table>
        <tbody>
          {o.items.map((i) => (
            <tr key={i.sku + i.gift}>
              <td>
                <span className="check" aria-hidden="true" />
                <strong>{i.qty} ×</strong> {i.title}
                {i.variant && <> · {i.variant}</>}
                {i.gift && <> (gift)</>}
                <div className="muted" style={{ paddingLeft: 17 }}>
                  {i.sku}
                  {i.preorder ? " · pre-order" : ""}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="rule" />
      <div>Items: {o.items.reduce((n, i) => n + i.qty, 0)}</div>
      {o.giftMessage && (
        <div style={{ marginTop: 6 }}>
          <strong>Gift wrap</strong> — note: “{o.giftMessage}”
        </div>
      )}
      {o.note && <div style={{ marginTop: 6 }}>Customer note: {o.note}</div>}
      <div style={{ marginTop: 8 }}>
        <Barcode value={o.orderNumber} bar={width === "80mm" ? 1.1 : 1.4} />
      </div>
    </article>
  );
}

export function LabelSheet({ o, store, width }: { o: PrintOrder; store: PrintStore; width: PrintWidth }) {
  return (
    <article className="sheet" aria-label={`Shipping label ${o.orderNumber}`}>
      <div className="muted">
        FROM: {store.name} · {store.phone}
        {store.pickupAddress ? ` · ${store.pickupAddress}` : ""}
      </div>
      <div className="solid" />
      <div className="muted">TO:</div>
      <div className="big">{o.address[0]}</div>
      {o.address.slice(1).map((l) => (
        <div key={l} style={{ fontSize: "1.1em" }}>
          {l}
        </div>
      ))}
      <div className="big" style={{ marginTop: 4 }}>
        {o.customer.phone}
      </div>
      <div className="box">
        {o.collectCents ? (
          <>
            <div>COD — COLLECT</div>
            <div className="big">{formatCents(o.collectCents)}</div>
          </>
        ) : (
          <span className="big">PREPAID — DO NOT COLLECT</span>
        )}
      </div>
      <div>
        {o.courier}
        {o.waybill ? ` · Waybill ${o.waybill}` : ""}
      </div>
      <div style={{ marginTop: 6 }}>
        <Barcode value={o.waybill ?? o.orderNumber} height={48} bar={width === "80mm" ? 1.2 : 1.5} />
      </div>
      <div className="muted" style={{ textAlign: "center" }}>
        Order {o.orderNumber} · {o.items.reduce((n, i) => n + i.qty, 0)} item(s)
      </div>
    </article>
  );
}
