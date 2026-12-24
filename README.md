# ONE PLUSH — oneplush.lk (re-deploy)

Luxury beauty e-commerce for Sri Lanka: storefront + admin dashboard.
Next.js 16 · MongoDB Atlas · Cloudflare R2 · Tailwind CSS v4 + shadcn/ui · PayHere · Pronto Lanka.

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the folder tree and packages, and [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for going live and **every environment variable**.

## Getting started

```bash
npm install
# create .env (git-ignored): secret keys and email addresses only — see docs/DEPLOYMENT.md
# all other settings are in lib/config/app.ts
npm run dev                    # http://localhost:3000
```

| Script                        | What it does                                                                                               |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `npm run dev`                 | Dev server (Turbopack)                                                                                     |
| `npm run build` / `npm start` | Production build / serve                                                                                   |
| `npm run lint`                | ESLint (Next core-web-vitals + TypeScript)                                                                 |
| `npm run typecheck`           | `tsc --noEmit` (strict)                                                                                    |
| `npm run format`              | Prettier + Tailwind class sorting                                                                          |
| `npm run seed`                | Seed settings, categories, brands, demo products, promotions, delivery zones (`-- --dry-run` needs no DB)  |
| `npm run settings`            | Shows or changes payment, delivery and gift-wrap settings from the terminal (the same as Admin → Settings) |
| `npm run db:dev`              | Local MongoDB for development (see note on Windows Smart App Control)                                      |
| `npm test`                    | Unit tests (Vitest): pricing, offers, PayHere signatures, auth, images, emails                             |
| `npm run test:db`             | Database tests (checkout, auth, catalogue) against the database in `.env`                                  |
| `npm run test:e2e`            | Browser tests (Playwright + axe) on their own database `oneplush_e2e`, using the installed Microsoft Edge  |
| `npm run brand:assets`        | Rebuilds logo variants, favicon, OG image from `assets/brand/oneplush-logo-source.webp`                    |

## Build status

| Phase | Scope                                                                                                                                                        | Status                       |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------- |
| 1     | Setup, design system, header/footer, home page                                                                                                               | ✅                           |
| 2     | Database models, seed, R2 upload + image pipeline (pre-made WebP variants)                                                                                   | ✅ needs R2 keys to run live |
| 3     | Accounts: register + email confirmation, sign-in with an emailed code (staff and customers), lockout, reset, sessions, rate limits, Turnstile, roles         | ✅                           |
| 4     | Catalogue: listings with filters, product pages, typo-tolerant search, sitemap + structured data                                                             | ✅                           |
| 5     | Bag, wishlist, guest + account checkout, delivery zones, order page and emails                                                                               | ✅                           |
| 6     | PayHere (hosted page, signed notify, retries), COD, bank transfer                                                                                            | ✅ tested with the sandbox   |
| 7     | Admin: products, inventory, catalogue, content, orders, payments, manual orders                                                                              | ✅                           |
| 8     | Printing: 80 mm / 100 mm / A4 invoices, packing slips, labels, PDF invoices, Pronto CSV                                                                      | ✅                           |
| 9     | Promotions: sales, flash sales with countdown, tiered and gift offers, discount codes, performance report                                                    | ✅                           |
| 10    | Customer account: orders, re-order, invoices, profile, email change, deletion request; guest tracking; reviews; stock and price alerts; abandoned-bag emails | ✅                           |
| 11    | Admin: settings, delivery rates, customers, staff invitations and roles, activity log, notifications, reports (CSV / Excel / print)                          | ✅                           |
| 12    | SEO (Organization + Store data), security headers, cookie consent + GA4 / Meta, offline page, browser and accessibility tests, docs                          | ✅                           |

## Design system (Phase 1)

- **Tokens** live in `app/globals.css` (colours matched to the approved sample site). Tailwind classes: `bg-cream`, `text-ink`, `border-line`, `text-taupe-strong`, `bg-brand-accent`, `bg-promo`, `bg-footer` …
- **One fixed theme**: cream / ink / champagne, as on the sample site. The client decided against the Dark Purple accent and theme switching, so there is no accent or dark-mode toggle.
- **Fonts**: Cormorant Garamond (headlines, italic emphasis) + Manrope (UI), self-hosted by `next/font`.
- **Store settings** (phone, email, map, tagline, announcements, thresholds) are seed defaults in `lib/config/site.ts`, read through `getSiteSettings()` so they move to MongoDB without touching components.

## Catalogue & search (Phase 4)

- **Pages:** `/c/[category]`, `/brands`, `/brands/[slug]`, `/new-in`, `/best-sellers`, `/offers`, `/pre-order`, `/search`, `/p/[slug]`.
  Filters live in the URL; `lib/catalog/filters.ts` is the only place that reads them, and it drops anything not on its list.
- **Data:** `lib/catalog/queries.ts`. Every read is cached and tagged (`lib/catalog/tags.ts`), so admin edits (Phase 7) refresh the right pages.
- **Search:** Atlas Search index `product_search`, created by `npm run seed`. Without Atlas (or while the index builds) a plain word match is used, with no typo tolerance.
  Everyday words ("sunscreen" → SPF / sun care) are mapped in `lib/catalog/search-terms.ts`.
- **SEO:** `app/sitemap.ts`, `app/robots.ts`, JSON-LD in `lib/seo/`. The site address used by canonical links and the sitemap is in `lib/config/app.ts` (`https://oneplush.lk` in production).
- **Product videos** only play from the media domain (`.mp4` / `.webm`).

## Bag & checkout (Phase 5)

- **Bag:** kept on the server (`lib/cart/`). Guests hold a random cookie and the database stores only its hash. Signing in merges the guest bag and wishlist into the account.
- **Totals:** `lib/cart/pricing.ts` is the only place money is added up. The browser never sends prices; it sends the total it showed, and the order is refused if the server's total differs.
- **Placing an order:** `lib/orders/place.ts` empties the bag, takes stock, uses the coupon and creates the order in one database transaction. Pressing the button twice gives one order.
- **Order page:** `/order/<token>`. The link is secret and not guessable; keep it out of logs and analytics.
- **Payment methods** are off until switched on:
  `npm run settings -- cod=on cod-limit=25000 cod-fee=100`
  `npm run settings -- bank=on "bank-details=…"` · `npm run settings -- gift=on gift-price=250`
- **Bank transfer** orders hold their stock for 48 hours (`BANK_TRANSFER_HOLD_HOURS`). `GET /api/cron/release-stock` (Bearer `CRON_SECRET`) returns the stock of unpaid orders; it still has to be scheduled at deployment.
- **Delivery fees** are one flat rate per district, whatever the weight, and free over the free-delivery amount. See them with `npm run settings`; change one with `npm run settings -- rate:Kandy=550`.
  The starting rates are placeholders. To charge by weight later, set `extra-kg` (products without a weight count as 300 g).
- **Practice shop:** `node scripts/dev-sandbox.mjs` runs the site on port 3006 against a separate database, `oneplush_sandbox`, so test orders never touch the real one. Only one dev server can run per folder, so stop `npm run dev` first.
- **Order updates** go by email only (client's decision, no SMS).

## Image rules (Section 12A)

`next.config.ts` holds the 12A.1 config (WebP only, fixed sizes, `qualities: [75, 90]`, 31-day TTL). `remotePatterns` is intentionally empty: R2 images are pre-made WebP variants picked by a custom loader, so they cost **zero** Vercel image transformations, and nobody can use our optimiser to resize other sites' images (see docs/IMAGE-GUIDE.md).
Next 16 deprecated `priority` → the single LCP image per page uses `preload` + `loading="eager"` + `fetchPriority="high"`.
Logos/icons use `unoptimized`. Products without photos render as inline-SVG still-lifes (`components/store/product-art.tsx`) — zero image requests.

**Images:** every upload point, its ratio and the R2 setup are in [docs/IMAGE-GUIDE.md](docs/IMAGE-GUIDE.md). Try the uploaders locally at `/dev/uploads` (without R2 keys, signed in at `/admin/login`).

## Authentication & security (Phase 3)

- **Customers:** `/account/register` → email link (`/verify-email`) → `/account/login` → 6-digit code emailed to them (so a mistyped email can't be used to sign in). Unverified accounts can't sign in.
  Forgot/reset at `/account/forgot-password`. Sessions and "sign out everywhere" are at `/account/security`.
- **Staff:** separate sign-in at `/admin/login` → 6-digit code sent to the staff member's email → `/admin`. No authenticator app (client's decision).
  A code works once, for 10 minutes and 5 guesses, only in the browser that entered the password. Live sign-in needs `RESEND_API_KEY`.
  The seeded super admin must change the temporary password on first sign-in.
- **How it works:** `lib/auth/service.ts` holds the rules, `lib/auth/session.ts` the sessions (DB-backed, hashed tokens),
  `lib/auth/guards.ts` the per-request checks, and `lib/auth/rbac.ts` the role → permission map.
  `proxy.ts` only does a quick cookie check; every page, action and API route re-checks on the server.
- **Emails in development:** without `RESEND_API_KEY` nothing is sent. Messages are written to `.mail/` and shown at **/dev/mail**.
- **Local database:** `npm run db:dev`, or a local MongoDB Community install, or an Atlas URI in `MONGODB_URI`.
  Then run `npm run seed` with `SEED_SUPERADMIN_EMAIL` / `SEED_SUPERADMIN_PASSWORD` set.
  - **Windows Smart App Control** blocks the unsigned MongoDB binary that `db:dev` downloads.
    On such PCs install MongoDB Community Server (signed): `winget install MongoDB.Server`.

## Later phases (6–12), in short

- **Payments:** `lib/payments/payhere.ts` builds the signed request; `/api/payhere/notify` is the only place an order becomes paid (checks the md5sig and the amount). The return page only reads the status.
- **Promotions:** `lib/promotions/` + `lib/cart/promotions.ts`. A sale shows its reduced price on cards and the product page; in the bag the usual price is shown with an offer line underneath. Totals are identical either way. Offers that can't be combined stop codes and other offers.
- **Account:** `/account/orders`, `/account/profile`, `/track` (guests: order number + email or phone). Reviews are moderated in Admin → Reviews. Price alerts fire when the base price is lowered (not for timed sales).
- **Abandoned bags:** signed-in customers who agreed to marketing emails get one reminder 3–48 hours after leaving a bag (`/api/cron/abandoned-bags`, hourly). Guests are not emailed.
- **Reports:** Admin → Reports — over time, products with profit (uses today's cost prices), brands, categories, payment methods, districts, discounts, tax, stock value; Excel, CSV, or print / save as PDF.
- **Staff:** Admin → Staff sends an invitation link (72 hours). The last super admin can't be removed; role changes sign the person out everywhere.
- **Cookies:** essential cookies only until the visitor agrees. Google Analytics and the Meta pixel load only after consent and only when their IDs are set, never on account, order or tracking pages, and never with the query string. "Cookie settings" in the footer changes the choice.
- **Offline:** `public/sw.js` caches only `offline.html` and the logo (production only). Nothing else is cached, so prices and stock are always live.
- **Security policy:** see docs/DEPLOYMENT.md §7 — why inline scripts are allowed without nonces.
- **Left out on purpose:** Google sign-in, SMS, Sentry, review photos, bank-slip upload (customers send slips on WhatsApp), embedded map (a link to Google Maps instead), TanStack Table (plain server-rendered tables).
