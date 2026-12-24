"use client";

import Link from "next/link";
import { useEffect, useId, useState, useSyncExternalStore } from "react";
import { consentStore, onOpenCookieSettings, openCookieSettings } from "@/components/consent/consent-store";

const btn =
  "inline-flex min-h-11 items-center justify-center px-5 text-xs font-medium tracking-[0.14em] uppercase transition-colors";

/** Removes analytics/marketing cookies already set on this domain. */
function clearTrackingCookies() {
  for (const c of document.cookie.split(";")) {
    const name = c.split("=")[0]?.trim();
    if (!name || !/^(_ga|_gid|_gat|_fbp|_fbc)/.test(name)) continue;
    const host = location.hostname;
    for (const domain of ["", host, `.${host}`, `.${host.split(".").slice(-2).join(".")}`]) {
      document.cookie = `${name}=; Max-Age=0; path=/${domain ? `; domain=${domain}` : ""}`;
    }
  }
}

export function CookieBanner() {
  const consent = useSyncExternalStore(consentStore.subscribe, consentStore.get, consentStore.getServer);
  const [panel, setPanel] = useState<null | { analytics: boolean; marketing: boolean }>(null);
  const id = useId();

  useEffect(
    () =>
      onOpenCookieSettings(() =>
        setPanel({ analytics: !!consentStore.get()?.analytics, marketing: !!consentStore.get()?.marketing }),
      ),
    [],
  );

  const save = (analytics: boolean, marketing: boolean) => {
    const before = consentStore.get();
    consentStore.set({ analytics, marketing });
    setPanel(null);
    // Taking consent back: clear their cookies and reload so the scripts are gone too.
    if ((before?.analytics && !analytics) || (before?.marketing && !marketing)) {
      clearTrackingCookies();
      location.reload();
    }
  };

  if (consent === undefined) return null; // not hydrated yet
  if (consent && !panel) return null;

  return (
    <section
      role="dialog"
      aria-modal="false"
      aria-labelledby={`${id}-t`}
      className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-xl border border-line bg-white p-5 shadow-[0_12px_40px_-12px_rgb(0_0_0/0.25)] sm:inset-x-6 sm:bottom-6 sm:p-6"
    >
      <h2 id={`${id}-t`} className="font-serif text-xl font-light">
        {panel ? "Cookie settings" : "Your privacy"}
      </h2>
      {!panel ? (
        <>
          <p className="mt-2 text-sm leading-relaxed text-taupe-strong">
            We use essential cookies to run the shop. With your OK we’d also use analytics and marketing cookies to
            improve the site and our adverts.{" "}
            <Link href="/cookies" className="underline underline-offset-4">
              Cookie policy
            </Link>
          </p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              className={`${btn} bg-ink text-cream hover:bg-ink/90`}
              onClick={() => save(true, true)}
            >
              Accept all
            </button>
            <button
              type="button"
              className={`${btn} border border-ink hover:bg-ink hover:text-cream`}
              onClick={() => save(false, false)}
            >
              Essential only
            </button>
            <button
              type="button"
              className={`${btn} underline underline-offset-4 sm:ml-auto`}
              onClick={() => setPanel({ analytics: false, marketing: false })}
            >
              Choose
            </button>
          </div>
        </>
      ) : (
        <>
          <ul className="mt-3 divide-y divide-line text-sm">
            <li className="flex items-start justify-between gap-4 py-3">
              <span>
                <span className="font-medium">Essential</span>
                <span className="block text-taupe-strong">Sign-in, your bag and form protection. Always on.</span>
              </span>
              <span className="text-xs text-taupe-strong">Always on</span>
            </li>
            {(
              [
                ["analytics", "Analytics", "Google Analytics: which pages are useful."],
                ["marketing", "Marketing", "Meta pixel: how our adverts perform."],
              ] as const
            ).map(([k, label, text]) => (
              <li key={k} className="flex items-start justify-between gap-4 py-3">
                <label htmlFor={`${id}-${k}`} className="cursor-pointer">
                  <span className="font-medium">{label}</span>
                  <span className="block text-taupe-strong">{text}</span>
                </label>
                <input
                  id={`${id}-${k}`}
                  type="checkbox"
                  role="switch"
                  className="mt-1 size-5 accent-ink"
                  checked={panel[k]}
                  onChange={(e) => setPanel({ ...panel, [k]: e.target.checked })}
                />
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              className={`${btn} bg-ink text-cream hover:bg-ink/90`}
              onClick={() => save(panel.analytics, panel.marketing)}
            >
              Save choices
            </button>
            <button
              type="button"
              className={`${btn} border border-ink hover:bg-ink hover:text-cream`}
              onClick={() => save(true, true)}
            >
              Accept all
            </button>
          </div>
        </>
      )}
    </section>
  );
}

export function CookieSettingsLink({ className }: { className?: string }) {
  return (
    <button type="button" onClick={openCookieSettings} className={className}>
      Cookie settings
    </button>
  );
}
