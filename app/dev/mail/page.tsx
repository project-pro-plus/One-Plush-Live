import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";

export const metadata = { title: "Dev outbox", robots: { index: false, follow: false } };

type Mail = { id: string; to: string; from: string; subject: string; html: string; text: string; at: string };

/** DEVELOPMENT ONLY — emails "sent" with no email service set up (no Resend key, no SMTP) are written to .mail/ and shown here. */
async function Outbox({ searchParams }: { searchParams: PageProps<"/dev/mail">["searchParams"] }) {
  await connection();
  const dir = path.join(process.cwd(), ".mail");
  const files = (await readdir(dir).catch(() => [] as string[]))
    .filter((f) => f.endsWith(".json"))
    .sort()
    .reverse()
    .slice(0, 50);
  const mails: Mail[] = await Promise.all(
    files.map(async (f) => JSON.parse(await readFile(path.join(dir, f), "utf8")) as Mail),
  );
  const { id } = await searchParams;
  const open = mails.find((m) => m.id === id) ?? mails[0];
  // The same link appears twice (button + "paste this link"), so de-duplicate.
  const links = open ? [...new Set([...open.text.matchAll(/https?:\/\/[^\s)\]]+/g)].map((m) => m[0]))] : [];

  if (!mails.length)
    return <p className="text-sm text-taupe-strong">No emails yet. Register or reset a password to see one here.</p>;
  return (
    <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
      <ul className="divide-y divide-line border border-line bg-white">
        {mails.map((m) => (
          <li key={m.id}>
            <Link
              href={`/dev/mail?id=${m.id}`}
              className={`block px-4 py-3 text-sm ${m.id === open?.id ? "bg-sand" : "hover:bg-ivory"}`}
            >
              <span className="block truncate font-medium">{m.subject}</span>
              <span className="block truncate text-xs text-taupe-strong">
                {m.to} · {new Date(m.at).toLocaleTimeString()}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {open && (
        <div className="min-w-0 space-y-4">
          <div className="text-sm">
            <p>
              <b>To:</b> {open.to} · <b>From:</b> {open.from}
            </p>
            <p>
              <b>Subject:</b> {open.subject}
            </p>
          </div>
          {links.length > 0 && (
            <div className="border border-line bg-white p-3 text-xs">
              <p className="mb-1 font-medium">Links in this email</p>
              {links.map((l) => (
                <a
                  key={l}
                  href={l.replace(/^https?:\/\/[^/]+/, "")}
                  className="block truncate text-champagne-deep underline"
                >
                  {l}
                </a>
              ))}
            </div>
          )}
          {/* No allow-scripts: the email HTML can't run code or navigate this page. allow-same-origin only
              lets the frame load its images (some browsers block them in fully opaque frames). */}
          <iframe
            title={open.subject}
            srcDoc={open.html}
            sandbox="allow-same-origin"
            className="h-[44rem] w-full border border-line bg-white"
          />
        </div>
      )}
    </div>
  );
}

export default function DevMailPage({ searchParams }: PageProps<"/dev/mail">) {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <main className="container-lux py-10">
      <p className="eyebrow text-taupe-strong">Development only</p>
      <h1 className="mt-2 mb-8 text-4xl">Email outbox</h1>
      <Suspense fallback={null}>
        <Outbox searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
