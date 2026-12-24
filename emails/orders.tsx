import { Column, Hr, Row, Section, Text } from "@react-email/components";
import type { OrderView } from "@/lib/orders/view";
import { formatCents } from "@/lib/format";
import { PAYMENT_LABEL as METHOD, type OrderStatus } from "@/lib/orders/status";
import { CTA, Details, EmailLayout, Heading, P, SITE_URL } from "./layout";

const small = { fontSize: 13, lineHeight: "20px", margin: 0 } as const;
const muted = { ...small, color: "#6e5f51" } as const;
const right = { ...small, textAlign: "right" as const, whiteSpace: "nowrap" as const };

export const when = (iso: string) =>
  new Intl.DateTimeFormat("en-LK", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Colombo" }).format(
    new Date(iso),
  );

export function totalRows(o: OrderView): [string, string][] {
  const p = o.pricing;
  const rows: [string, string][] = [["Subtotal", formatCents(p.subtotalCents)]];
  for (const d of o.discounts) if (d.amountCents) rows.push([d.label, `− ${formatCents(d.amountCents)}`]);
  rows.push([
    o.delivery.method === "express" ? "Express delivery" : "Delivery",
    p.deliveryCents ? formatCents(p.deliveryCents) : "Free",
  ]);
  if (o.giftWrap) rows.push(["Gift wrap", p.giftWrapCents ? formatCents(p.giftWrapCents) : "Free"]);
  if (p.codFeeCents) rows.push(["Cash on delivery fee", formatCents(p.codFeeCents)]);
  return rows;
}

function Items({ order }: { order: OrderView }) {
  return (
    <Section style={{ margin: "8px 0 18px" }}>
      {order.items.map((i) => (
        <Row key={i.id} style={{ borderBottom: "1px solid #e7e1d8" }}>
          <Column style={{ padding: "12px 0" }}>
            <Text style={muted}>{i.brandName}</Text>
            <Text style={small}>{i.title}</Text>
            <Text style={muted}>
              {[
                i.variant,
                `Qty ${i.qty}`,
                i.preOrderEtaDays ? `Pre-order, about ${i.preOrderEtaDays} working days` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </Text>
          </Column>
          <Column style={{ padding: "12px 0", verticalAlign: "top" }}>
            <Text style={right}>{formatCents(i.lineCents)}</Text>
          </Column>
        </Row>
      ))}
      <Section style={{ paddingTop: 12 }}>
        {totalRows(order).map(([k, v]) => (
          <Row key={k}>
            <Column>
              <Text style={muted}>{k}</Text>
            </Column>
            <Column>
              <Text style={right}>{v}</Text>
            </Column>
          </Row>
        ))}
        <Hr style={{ borderColor: "#e7e1d8", margin: "10px 0" }} />
        <Row>
          <Column>
            <Text style={{ ...small, fontWeight: 600 }}>Total</Text>
          </Column>
          <Column>
            <Text style={{ ...right, fontWeight: 600 }}>{formatCents(order.pricing.totalCents)}</Text>
          </Column>
        </Row>
      </Section>
    </Section>
  );
}

/** Sent to the customer as soon as the order is placed. */
export function OrderConfirmation({
  order,
  url,
  bankInstructions,
}: {
  order: OrderView;
  url: string;
  bankInstructions?: string;
}) {
  const bank = order.payment.method === "bank_transfer" && order.payment.status !== "paid";
  const paid = order.payment.status === "paid";
  return (
    <EmailLayout preview={`Your ONE PLUSH order ${order.orderNumber}`}>
      <Heading>
        Thank you, <em>{order.customer.firstName}</em>
      </Heading>
      <P>
        We’ve received your order <strong>{order.orderNumber}</strong>
        {bank
          ? ". We’ll start packing it as soon as your bank transfer arrives."
          : paid
            ? " and your payment. We’re getting it ready."
            : " and we’re getting it ready."}
      </P>
      {bank && (
        <>
          <P>
            Please transfer <strong>{formatCents(order.pricing.totalCents)}</strong> with{" "}
            <strong>{order.orderNumber}</strong> as the reference
            {order.heldUntil ? ` by ${when(order.heldUntil)}. After that the order is cancelled` : ""}.
          </P>
          {bankInstructions && (
            <Section style={{ backgroundColor: "#faf7f2", padding: "14px 18px", margin: "8px 0 18px" }}>
              <Text style={{ ...small, whiteSpace: "pre-line" }}>{bankInstructions}</Text>
            </Section>
          )}
        </>
      )}
      <Items order={order} />
      <Details
        rows={[
          ["Payment", METHOD[order.payment.method]],
          ["Delivery", `${order.delivery.method === "express" ? "Express" : "Standard"} · ${order.delivery.eta}`],
          ["Delivering to", order.address.join(", ")],
          ...(order.giftMessage ? ([["Gift message", order.giftMessage]] as [string, string][]) : []),
        ]}
      />
      <CTA href={url}>View your order</CTA>
      <P muted>
        This link opens your order without signing in, so please don’t share it. Questions? Reply to this email or
        message us on WhatsApp at 077 757 7576.
      </P>
    </EmailLayout>
  );
}

/** The card was declined or the payment page failed. The order waits a little longer. */
export function PaymentFailed({ order, url }: { order: OrderView; url: string }) {
  return (
    <EmailLayout preview={`Payment didn’t go through for ${order.orderNumber}`}>
      <Heading>
        Your payment <em>didn’t</em> go through
      </Heading>
      <P>
        Nothing was charged for order <strong>{order.orderNumber}</strong>. Your items are still set aside
        {order.heldUntil ? ` until ${when(order.heldUntil)}` : ""}, so you can try again with the same card or another
        one.
      </P>
      <CTA href={url}>Try the payment again</CTA>
      <Items order={order} />
      <P muted>Need a hand? Reply to this email or message us on WhatsApp at 077 757 7576.</P>
    </EmailLayout>
  );
}

const UPDATE: Partial<Record<OrderStatus, { title: string; em: string; body: string }>> = {
  paid: { title: "Payment", em: "received", body: "Thank you. We’re getting your order ready." },
  handed_to_courier: { title: "It’s on its", em: "way", body: "Your order is with Pronto Lanka." },
  out_for_delivery: {
    title: "Arriving",
    em: "today",
    body: "Your order is out for delivery. Please keep your phone nearby.",
  },
  delivered: {
    title: "Your order has",
    em: "arrived",
    body: "We hope you love it. When you’ve tried it, a short review helps other shoppers choose.",
  },
  cancelled: { title: "Your order was", em: "cancelled", body: "Nothing more will be sent or charged for this order." },
  refunded: {
    title: "Your",
    em: "refund",
    body: "We’ve sent your money back. Banks can take 5–10 working days to show it.",
  },
  returned: { title: "We’ve received your", em: "return", body: "We’ll check it and be in touch about the next step." },
};

/** One email for each step the customer cares about. */
export function OrderUpdate({
  order,
  url,
  status,
  message,
  personal = false,
}: {
  order: OrderView;
  url: string;
  status: OrderStatus;
  message?: string;
  /** A note written by the team, not a change of status. */
  personal?: boolean;
}) {
  const t = personal
    ? { title: "A note about", em: "your order", body: "" }
    : (UPDATE[status] ?? { title: "Your order", em: "", body: "" });
  const shipped = status === "handed_to_courier" || status === "out_for_delivery";
  const cod = order.payment.method === "cod" && order.payment.status !== "paid";
  return (
    <EmailLayout preview={`${t.title} ${t.em} · ${order.orderNumber}`}>
      <Heading>
        {t.title} <em>{t.em}</em>
      </Heading>
      {t.body && <P>{t.body}</P>}
      {message && <P>{message}</P>}
      <Details
        rows={[
          ["Order", order.orderNumber],
          ...(shipped && order.courier.waybill
            ? ([["Tracking number", order.courier.waybill]] as [string, string][])
            : []),
          ...(shipped && cod
            ? ([["To pay on delivery", formatCents(order.pricing.totalCents)]] as [string, string][])
            : []),
          ...(status === "refunded"
            ? ([["Refunded", formatCents(order.payment.refundedCents)]] as [string, string][])
            : []),
        ]}
      />
      {shipped && order.courier.trackingUrl ? (
        <CTA href={order.courier.trackingUrl}>Track your parcel</CTA>
      ) : (
        <CTA href={status === "delivered" ? `${url}#review` : url}>
          {status === "delivered" ? "Review your order" : "View your order"}
        </CTA>
      )}
      <P muted>Questions? Reply to this email or message us on WhatsApp at 077 757 7576.</P>
    </EmailLayout>
  );
}

/** Sent to the store (ADMIN_ALERT_EMAIL). */
export function AdminNewOrder({ order }: { order: OrderView }) {
  return (
    <EmailLayout preview={`${order.orderNumber} · ${formatCents(order.pricing.totalCents)}`}>
      <Heading>New order {order.orderNumber}</Heading>
      <Details
        rows={[
          ["Placed", when(order.placedAt)],
          ["Customer", `${order.customer.firstName} ${order.customer.lastName}${order.isGuest ? " (guest)" : ""}`],
          ["Phone", order.customer.phone],
          ["Email", order.customer.email],
          ["Payment", METHOD[order.payment.method]],
          ["Delivery", `${order.delivery.method === "express" ? "Express" : "Standard"} · ${order.address.join(", ")}`],
          ...(order.giftWrap ? ([["Gift wrap", order.giftMessage || "Yes, no message"]] as [string, string][]) : []),
          ...(order.note ? ([["Customer note", order.note]] as [string, string][]) : []),
        ]}
      />
      <Items order={order} />
      <P muted>{SITE_URL.replace(/^https?:\/\//, "")}</P>
    </EmailLayout>
  );
}
