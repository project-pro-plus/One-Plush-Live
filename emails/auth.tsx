import { Code, CTA, Details, EmailLayout, Heading, P, SecurityNote, SITE_URL } from "./layout";

type Who = { firstName: string };
type Where = { device: string; ip: string; when: string };

export function VerifyEmail({ firstName, url }: Who & { url: string }) {
  return (
    <EmailLayout preview="Confirm your email to finish creating your ONE PLUSH account">
      <Heading>Confirm your email</Heading>
      <P>Hello {firstName},</P>
      <P>Welcome to ONE PLUSH. Please confirm this is your email address to activate your account.</P>
      <CTA href={url}>Confirm my email</CTA>
      <P muted>
        This link expires in 24 hours and can be used once. If you didn’t create an account, you can ignore this email.
      </P>
    </EmailLayout>
  );
}

/** Sent when someone tries to register with an email that already has an account (no enumeration on the site). */
export function AlreadyRegistered({ firstName }: Who) {
  return (
    <EmailLayout preview="You already have a ONE PLUSH account">
      <Heading>You already have an account</Heading>
      <P>Hello {firstName},</P>
      <P>Someone (hopefully you) tried to create a ONE PLUSH account with this email address. You already have one.</P>
      <CTA href={`${SITE_URL}/account/login`}>Sign in</CTA>
      <P muted>
        Forgotten your password? You can reset it from the sign-in page. If this wasn’t you, no action is needed.
      </P>
    </EmailLayout>
  );
}

export function Welcome({ firstName }: Who) {
  return (
    <EmailLayout preview="Your ONE PLUSH account is ready">
      <Heading>
        Welcome, <em>{firstName}</em>
      </Heading>
      <P>Your email is confirmed and your account is ready.</P>
      <P>
        Discover authentic luxury skincare, makeup and fragrance — in stock in Colombo or pre-ordered for you. Our
        beauty concierge is on WhatsApp at 077 757 7576 whenever you need advice.
      </P>
      <CTA href={`${SITE_URL}/new-in`}>Shop new arrivals</CTA>
    </EmailLayout>
  );
}

export function PasswordReset({ firstName, url }: Who & { url: string }) {
  return (
    <EmailLayout preview="Reset your ONE PLUSH password">
      <Heading>Reset your password</Heading>
      <P>Hello {firstName},</P>
      <P>We received a request to reset your password. Choose a new one using the button below.</P>
      <CTA href={url}>Choose a new password</CTA>
      <P muted>
        This link expires in 30 minutes and can be used once. If you didn’t ask for this, you can ignore this email —
        your password won’t change.
      </P>
    </EmailLayout>
  );
}

export function PasswordChanged({ firstName, device, ip, when }: Who & Where) {
  return (
    <EmailLayout preview="Your ONE PLUSH password was changed">
      <Heading>Your password was changed</Heading>
      <P>Hello {firstName},</P>
      <P>The password for your ONE PLUSH account was just changed, and you were signed out on all other devices.</P>
      <Details
        rows={[
          ["When", when],
          ["Device", device],
          ["IP address", ip],
        ]}
      />
      <SecurityNote />
    </EmailLayout>
  );
}

export function NewDeviceLogin({ firstName, device, ip, when }: Who & Where) {
  return (
    <EmailLayout preview="New sign-in to your ONE PLUSH account">
      <Heading>New sign-in</Heading>
      <P>Hello {firstName},</P>
      <P>Your ONE PLUSH account was just signed in to from a device we haven’t seen before.</P>
      <Details
        rows={[
          ["When", when],
          ["Device", device],
          ["IP address", ip],
        ]}
      />
      <P muted>
        If this was you, there’s nothing to do. You can review and sign out devices any time under Account → Security.
      </P>
      <SecurityNote />
    </EmailLayout>
  );
}

export function AccountLocked({ firstName, minutes, device, ip, when }: Who & Where & { minutes: number }) {
  return (
    <EmailLayout preview="Your ONE PLUSH account is temporarily locked">
      <Heading>Account temporarily locked</Heading>
      <P>Hello {firstName},</P>
      <P>
        There were 5 unsuccessful sign-in attempts, so we’ve locked your account for {minutes} minutes to keep it safe.
      </P>
      <Details
        rows={[
          ["Last attempt", when],
          ["Device", device],
          ["IP address", ip],
        ]}
      />
      <P>If it was you, wait {minutes} minutes and try again — or reset your password now:</P>
      <CTA href={`${SITE_URL}/account/forgot-password`}>Reset password</CTA>
    </EmailLayout>
  );
}

/** Two-step sign-in. The code is not in the subject, so it stays off lock screens. */
export function SignInCode({
  firstName,
  code,
  minutes,
  staff,
  device,
  ip,
  when,
}: Who & Where & { code: string; minutes: number; staff?: boolean }) {
  return (
    <EmailLayout preview="Use this code to finish signing in">
      <Heading>Your sign-in code</Heading>
      <P>Hello {firstName},</P>
      <P>Enter this code to finish signing in to {staff ? "the ONE PLUSH admin" : "your ONE PLUSH account"}:</P>
      <Code>{code}</Code>
      <P muted>It works once, for {minutes} minutes. Never share it: we will not ask you for it.</P>
      <Details
        rows={[
          ["When", when],
          ["Device", device],
          ["IP address", ip],
        ]}
      />
      <P muted>If you weren’t signing in, someone knows your password. Please change it straight away:</P>
      <CTA href={`${SITE_URL}/account/forgot-password`}>Reset password</CTA>
    </EmailLayout>
  );
}

export function NewsletterConfirm({ url }: { url: string }) {
  return (
    <EmailLayout preview="Confirm your subscription to The One Plush Circle">
      <Heading>
        One click to join <em>The One Plush Circle</em>
      </Heading>
      <P>Confirm your subscription for early access to launches, private offers and our beauty edits.</P>
      <CTA href={url}>Confirm subscription</CTA>
      <P muted>If you didn’t sign up, ignore this email and you won’t hear from us.</P>
    </EmailLayout>
  );
}

export function EmailChangeCode({ firstName, code, minutes }: Who & { code: string; minutes: number }) {
  return (
    <EmailLayout preview="Confirm your new email address">
      <Heading>Confirm your new email</Heading>
      <P>Hello {firstName},</P>
      <P>Enter this code in your ONE PLUSH account to start using this address:</P>
      <Code>{code}</Code>
      <P muted>It works once, for {minutes} minutes. If you didn’t ask for this, ignore this email: nothing changes.</P>
    </EmailLayout>
  );
}

export function EmailChanged({ firstName, newEmail, device, ip, when }: Who & Where & { newEmail: string }) {
  return (
    <EmailLayout preview="Your ONE PLUSH email address was changed">
      <Heading>Your email address was changed</Heading>
      <P>Hello {firstName},</P>
      <P>Your account now uses {newEmail}. Emails will no longer come to this address.</P>
      <Details
        rows={[
          ["When", when],
          ["Device", device],
          ["IP address", ip],
        ]}
      />
      <P muted>If this wasn’t you, reply to this email or call us straight away so we can secure your account.</P>
      <SecurityNote />
    </EmailLayout>
  );
}

export function DeletionRequested({ firstName }: Who) {
  return (
    <EmailLayout preview="We’ve received your request to delete your account">
      <Heading>We’ve received your request</Heading>
      <P>Hello {firstName},</P>
      <P>
        We’ll delete your ONE PLUSH account and personal details within 30 days and email you when it’s done. We keep
        order records only as long as the law requires.
      </P>
      <P muted>Changed your mind? Reply to this email before then and we’ll cancel the request.</P>
    </EmailLayout>
  );
}
