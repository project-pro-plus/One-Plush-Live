# ONE PLUSH — Architecture

Stack: **Next.js 16 (App Router, Cache Components, TypeScript strict) · MongoDB Atlas + Mongoose · Cloudflare R2 · Tailwind CSS v4 + shadcn/ui (Radix) · Motion · Zod · Resend + React Email · Cloudflare Turnstile · Upstash Redis · Sharp · PayHere · Pronto Lanka**

> Next 16 notes that change the brief slightly:
>
> - `middleware.ts` is now **`proxy.ts`** (a quick cookie check for /admin and /account; the real checks run on the server).
> - `<Image priority>` is deprecated → we use **`preload` + `loading="eager"` + `fetchPriority="high"`** on the one LCP image per page.
> - `images.qualities` is required → `[75, 90]`.
> - Cache Components is on: data is dynamic by default, and we opt into caching with `"use cache"` + `cacheTag()` (revalidated on admin edits).

## 1. Folder tree (as built)

```
app/
├─ (store)/                      storefront: shared header, footer, bag, cookie banner
│  ├─ page.tsx                   home (+ Organization / Store / WebSite structured data)
│  ├─ [slug]/                    content pages: about, contact, faq, delivery, returns, privacy, terms, cookies…
│  ├─ c/[...path]/ · brands/ · brands/[slug]/ · collections/[slug]/ · journal/ · journal/[slug]/
│  ├─ new-in/ · best-sellers/ · offers/ · pre-order/ · search/ · p/[slug]/
│  ├─ cart/ · checkout/ · order/[token]/ · order/[token]/pay/ · track/ · wishlist/
│  ├─ account/(auth)/            login, verify (emailed code), register, forgot-password, reset-password
│  ├─ account/(private)/         overview, orders, orders/[number], addresses, profile, security
│  └─ verify-email/ · newsletter/confirm/
├─ admin/
│  ├─ (gate)/                    login, verify, change-password, invite
│  ├─ (panel)/                   dashboard, orders (+new), payments, products, inventory (+history), catalog
│  │                             (brands, categories, filter + variant attributes, collections), promotions (+codes, report),
│  │                             content (banners, home, journal, navigation, pages), reviews, customers,
│  │                             reports, delivery, settings, staff, audit, notifications
│  └─ print/                     [kind] (bulk invoices / packing / labels) · invoice/[orderId]
├─ api/
│  ├─ payhere/notify             server-to-server payment result (the only place an order becomes paid)
│  ├─ cart · cart/quote · wishlist · search · catalog/cards
│  ├─ account/orders/[number]/invoice · admin/orders/[id]/invoice   PDF invoices
│  ├─ admin/orders/export · admin/products/export · admin/reports  CSV / Excel
│  ├─ upload/presign · upload/complete                              admin image uploads to R2
│  └─ cron/release-stock · cron/abandoned-bags                      scheduled in vercel.json
├─ dev/mail · dev/uploads · dev-media/                              development only (404 in production)
├─ layout.tsx · error.tsx · not-found.tsx · manifest.ts · robots.ts · sitemap.ts · icons
components/   account · admin · auth · brand · cart · catalog · checkout · consent · content · home ·
              layout · media · motion · order · print · product · store · ui
emails/       React Email templates: auth, orders, alerts, staff
lib/
├─ actions/        server actions ("use server"), admin ones in actions/admin/ — all Zod-checked and guarded
├─ admin/          admin data loaders, form schemas, reports, CSV, print data
├─ auth/           passwords (argon2 + breach check), sessions, emailed codes, roles (rbac.ts), guards
├─ cart/ · orders/ · payments/ · promotions/ · catalog/ · content/ · reviews/ · alerts/ · account/
├─ courier/        Pronto Lanka CSV export and tracking links
├─ invoice/        invoice numbers and PDF
├─ media/          R2 storage, upload tokens, Sharp pipeline, custom image loader
├─ security/       rate limits, Turnstile, request info, audit and security logs, HTTP errors
├─ seo/            JSON-LD helpers
└─ config/site.ts  built-in store defaults (overridden by Admin → Settings)
models/       Mongoose schemas: User, Session, Product, Catalog, Commerce (cart, coupons, offers),
              Order, Content, Media, System (audit, security events, notifications, invites, alerts)
scripts/      seed.ts · settings.ts · dev-sandbox.mjs (port 3006) · e2e-server.mjs + e2e-setup.ts (port 3100)
tests/        Vitest unit and database tests
e2e/          Playwright browser + axe accessibility tests
public/       brand images · sw.js (offline page only) · offline.html
proxy.ts · next.config.ts (security headers, CSP) · vercel.json (cron) · playwright.config.ts · vitest.config.mts
```

## 2. Packages

| Purpose            | Package                                                                                                                                         |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework          | `next@16`, `react@19`, `react-dom@19`, `typescript`                                                                                             |
| Styling / UI       | `tailwindcss@4`, `@tailwindcss/turbopack`, `tw-animate-css`, `class-variance-authority`, `cn`, `radix-ui` (shadcn/ui), `lucide-react`, `motion` |
| Validation / forms | `zod`, `react-hook-form`, `@hookform/resolvers`                                                                                                 |
| Database           | `mongoose`                                                                                                                                      |
| Images / storage   | `sharp`, `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`                                                                                  |
| Passwords          | `@node-rs/argon2`                                                                                                                               |
| Rate limits        | `@upstash/ratelimit`, `@upstash/redis` (falls back to MongoDB without keys)                                                                     |
| Email              | `resend`, `@react-email/components`                                                                                                             |
| Rich text          | `@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/pm`, `isomorphic-dompurify` (sanitising)                                                       |
| Charts             | `recharts`                                                                                                                                      |
| Print / PDF        | `jsbarcode`, `qrcode`, `@react-pdf/renderer`                                                                                                    |
| Excel export       | `write-excel-file`                                                                                                                              |
| Server-only guard  | `server-only`                                                                                                                                   |
| Tests              | `vitest`, `mongodb-memory-server`, `@playwright/test`, `@axe-core/playwright`                                                                   |
| Tooling            | `eslint`, `eslint-config-next`, `prettier`, `prettier-plugin-tailwindcss`, `shadcn`, `tsx`                                                      |

Not used (decided during the build): Auth.js (own session code instead, so emailed codes work for staff and customers), TanStack Table, dnd-kit, Sentry, papaparse (CSV is written by `lib/admin/csv.ts`).

## 3. Environment variables

The full list, with where each value comes from, is in [DEPLOYMENT.md](DEPLOYMENT.md#1-environment-variables).
