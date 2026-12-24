import { formatCents } from "@/lib/format";
import { CTA, EmailLayout, Heading, P } from "./layout";

const name = (brand: string, title: string, variant: string) => `${brand} ${title}${variant ? ` (${variant})` : ""}`;

export function BackInStock({
  title,
  brand,
  variant,
  url,
}: {
  title: string;
  brand: string;
  variant: string;
  url: string;
}) {
  return (
    <EmailLayout preview={`${title} is back in stock`}>
      <Heading>
        It’s <em>back</em>
      </Heading>
      <P>
        <strong>{name(brand, title, variant)}</strong> is back in stock. Popular shades go quickly, so we wanted you to
        hear first.
      </P>
      <CTA href={url}>Shop it now</CTA>
      <P muted>You asked us to tell you when it returned. We’ll only email you about this once.</P>
    </EmailLayout>
  );
}

export function PriceDrop({
  title,
  brand,
  variant,
  wasCents,
  nowCents,
  url,
}: {
  title: string;
  brand: string;
  variant: string;
  wasCents: number;
  nowCents: number;
  url: string;
}) {
  return (
    <EmailLayout preview={`${title} is now ${formatCents(nowCents)}`}>
      <Heading>
        A <em>lower</em> price
      </Heading>
      <P>
        <strong>{name(brand, title, variant)}</strong> is now {formatCents(nowCents)} (was {formatCents(wasCents)}).
      </P>
      <CTA href={url}>See it</CTA>
      <P muted>You asked us to watch this price. We’ll only email you about this once.</P>
    </EmailLayout>
  );
}

export function AbandonedBag({ firstName, items, url }: { firstName: string; items: string[]; url: string }) {
  return (
    <EmailLayout preview="Your bag is waiting">
      <Heading>
        Still <em>thinking</em> it over?
      </Heading>
      <P>Hello {firstName}, you left a few things in your bag:</P>
      <P>{items.join(" · ")}</P>
      <CTA href={url}>Return to your bag</CTA>
      <P muted>Prices and stock can change. You can turn these reminders off in your account.</P>
    </EmailLayout>
  );
}
