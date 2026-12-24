import { CTA, EmailLayout, Heading, P } from "./layout";

/** Short alert to the store's own inbox (payment problems, low stock, new reviews). */
export function StaffAlert({ title, body, url }: { title: string; body: string; url?: string }) {
  return (
    <EmailLayout preview={title}>
      <Heading>{title}</Heading>
      {body && <P>{body}</P>}
      {url && <CTA href={url}>Open in the admin</CTA>}
    </EmailLayout>
  );
}

export function StaffInvitation({ role, inviter, url }: { role: string; inviter: string; url: string }) {
  return (
    <EmailLayout preview="You’ve been invited to the ONE PLUSH admin">
      <Heading>
        Join the <em>team</em>
      </Heading>
      <P>
        {inviter} has invited you to the ONE PLUSH admin as <strong>{role}</strong>. Choose a password to open your
        account.
      </P>
      <CTA href={url}>Accept the invitation</CTA>
      <P muted>This link works once, for 72 hours. If you weren’t expecting it, you can ignore this email.</P>
    </EmailLayout>
  );
}

export function ContactMessage({
  name,
  email,
  phone,
  topic,
  message,
}: {
  name: string;
  email: string;
  phone: string;
  topic: string;
  message: string;
}) {
  return (
    <EmailLayout preview={`Message from ${name}`}>
      <Heading>
        A <em>message</em> from the website
      </Heading>
      <P>
        <strong>{name}</strong> · {email}
        {phone && ` · ${phone}`}
        <br />
        Topic: {topic}
      </P>
      <P>
        {message.split("\n").map((l, i) => (
          <span key={i}>
            {l}
            <br />
          </span>
        ))}
      </P>
      <P muted>Reply to this email to answer {name} directly.</P>
    </EmailLayout>
  );
}
