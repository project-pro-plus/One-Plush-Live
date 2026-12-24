import Link from "next/link";
import { mailTransport } from "@/lib/email/transport";

/** dev@example.com → d•••@example.com */
const masked = (email: string) => email.replace(/^(.).*(?=@)/, "$1•••");

export function CodeSentNote({ email }: { email: string }) {
  const localMail = process.env.NODE_ENV !== "production" && mailTransport() === "outbox";
  return (
    <p className="mt-2 mb-6 text-sm text-taupe-strong">
      We’ve emailed a 6-digit code to <span className="text-ink">{masked(email)}</span>. It works for 10 minutes.
      {localMail && (
        <>
          {" "}
          Email isn’t connected on this computer yet, so{" "}
          <Link href="/dev/mail" target="_blank" className="text-ink underline underline-offset-4">
            read the code here
          </Link>
          .
        </>
      )}
    </p>
  );
}
