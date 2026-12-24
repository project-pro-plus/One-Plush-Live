"use client";

import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { consentStore } from "@/components/consent/consent-store";
import { GA_ID, META_PIXEL_ID as PIXEL_ID } from "@/lib/config/app";

/** Pages whose address holds a private token or personal data are never reported. */
const PRIVATE = /^\/(account|order|verify-email|track|checkout\/(return|cancel))(\/|$)/;
/** Page address without the query string (it can hold search terms or codes). */
const safeUrl = (path: string) => `${location.origin}${path}`;

type W = Window & {
  dataLayer?: unknown[];
  gtag?: (...a: unknown[]) => void;
  fbq?: ((...a: unknown[]) => void) & {
    queue?: unknown[];
    loaded?: boolean;
    version?: string;
    callMethod?: (...a: unknown[]) => void;
    push?: unknown;
  };
};

function addScript(src: string) {
  if (document.querySelector(`script[src="${src}"]`)) return;
  const s = document.createElement("script");
  s.src = src;
  s.async = true;
  document.head.appendChild(s);
}

function startGa() {
  const w = window as W;
  if (w.gtag) return;
  w.dataLayer = w.dataLayer ?? [];
  // gtag must push the `arguments` object itself.
  w.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    w.dataLayer!.push(arguments);
  };
  w.gtag("consent", "default", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: "granted",
  });
  w.gtag("js", new Date());
  // Page views are sent by hand below, with a cleaned address and never from private pages.
  w.gtag("config", GA_ID, { send_page_view: false });
  addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`);
}

function startPixel() {
  const w = window as W;
  if (w.fbq) return;
  const q: unknown[] = [];
  const fbq = Object.assign((...a: unknown[]) => (fbq.callMethod ? fbq.callMethod(...a) : q.push(a)), {
    queue: q,
    loaded: true,
    version: "2.0",
    callMethod: undefined as ((...a: unknown[]) => void) | undefined,
  });
  w.fbq = fbq;
  (w as unknown as { _fbq: unknown })._fbq = fbq;
  // No automatic page views on address changes: we send them ourselves, never from private pages.
  (fbq as unknown as { disablePushState: boolean }).disablePushState = true;
  fbq("set", "autoConfig", false, PIXEL_ID);
  fbq("init", PIXEL_ID);
  addScript("https://connect.facebook.net/en_US/fbevents.js");
}

/**
 * Google Analytics 4 and the Meta pixel load ONLY after the visitor agrees, and
 * only when their IDs are set in lib/config/app.ts. Page views carry the path only (no query string),
 * and nothing is sent from account, order, tracking or payment-return pages.
 */
export function Analytics() {
  const consent = useSyncExternalStore(consentStore.subscribe, consentStore.get, consentStore.getServer);
  const path = usePathname();
  const ga = !!(consent?.analytics && GA_ID);
  const pixel = !!(consent?.marketing && PIXEL_ID);

  useEffect(() => {
    if (PRIVATE.test(path)) return;
    const w = window as W;
    if (ga) {
      startGa();
      w.gtag?.("event", "page_view", { page_location: safeUrl(path), page_title: document.title });
    }
    if (pixel) {
      startPixel();
      w.fbq?.("track", "PageView");
    }
  }, [path, ga, pixel]);

  return null;
}
