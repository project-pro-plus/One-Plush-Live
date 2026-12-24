# ONE PLUSH — Going live

Everything the site needs from outside services, in the order to set it up.
Secrets go **only** into `.env` on your computer and into **Vercel → Project → Settings → Environment Variables** for the live site. Never commit them; never paste them into chat or email.

## 1. Environment variables

`.env` (and Vercel's list) holds **only secret keys and email addresses**. Everything else is fixed in code, in
[`lib/config/app.ts`](../lib/config/app.ts): site address, database name (`One-Plush`), R2 bucket names, the Gmail server,
the admin IP allowlist and the Google Analytics / Meta pixel IDs. Change those there, not in `.env`.

New random secret (run once per secret):

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

| Variable                                                    | Needed             | What it is                                                                                                                 |
| ----------------------------------------------------------- | ------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| `MONGODB_URI`                                               | yes                | Atlas connection string (Atlas → Connect → Drivers)                                                                        |
| `ENCRYPTION_KEY`                                            | yes (live)         | random secret. Protects order links, sign-in codes and upload tokens. **Never change it after launch**                     |
| `CRON_SECRET`                                               | yes (live)         | random secret. Vercel sends it to the scheduled jobs                                                                       |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | yes (live)         | Cloudflare R2 token with Object Read & Write on both buckets. With them, pictures go to R2 by themselves                   |
| `PAYHERE_MERCHANT_ID`, `PAYHERE_MERCHANT_SECRET`            | yes                | PayHere → Settings → Domains & Credentials (the secret is per domain)                                                      |
| `PAYHERE_APP_ID`, `PAYHERE_APP_SECRET`                      | optional           | PayHere → Settings → API Keys; lets the admin check a payment with PayHere                                                 |
| `RESEND_API_KEY`                                            | this **or** Gmail  | Resend → API Keys, after verifying oneplush.lk                                                                             |
| `SMTP_USER`, `SMTP_PASS`                                    | this **or** Resend | the Google Workspace mailbox that sends, and its 16-character **app password** (Google Account → Security → App passwords) |
| `MAIL_FROM`                                                 | yes                | `ONE PLUSH <hello@oneplush.lk>`                                                                                            |
| `MAIL_NOREPLY`                                              | yes                | `ONE PLUSH <no-reply@oneplush.lk>` — sign-in codes and other automatic emails                                              |
| `MAIL_REPLY_TO`                                             | yes                | `hello@oneplush.lk` — where customers' replies go                                                                          |
| `ADMIN_ALERT_EMAIL`                                         | yes                | who gets new-order, low-stock and message alerts                                                                           |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`    | yes (live)         | Cloudflare → Turnstile → add oneplush.lk                                                                                   |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`        | recommended        | Upstash → Redis database (Singapore or Mumbai). Without it rate limits are kept in MongoDB                                 |
| `SEED_SUPERADMIN_EMAIL`, `SEED_SUPERADMIN_PASSWORD`         | first run only     | the owner's sign-in email and a temporary 12+ character password; remove after `npm run seed`                              |

**Email:** Resend wins if both are set. With neither, emails are only written to `.mail/` on your computer, so one is
required for the live site (sign-in codes). With Gmail, emails come **from the Gmail mailbox's address** (Gmail replaces
any other From address), shown as "ONE PLUSH"; replies still go to `MAIL_REPLY_TO`. Google allows about 2,000 emails a
day per Workspace mailbox. For launch, Resend from oneplush.lk looks more trustworthy and reaches inboxes more reliably.

**PayHere mode** is automatic: real payments on the live site (Vercel Production), PayHere's test system on your
computer and on Vercel Preview deployments.

## 2. Domain and Vercel

1. Point oneplush.lk's nameservers to Cloudflare.
2. Vercel → New Project → import the repository. Framework: Next.js. Add all variables above for **Production**.
3. Vercel → Domains: add `oneplush.lk` and `www.oneplush.lk` (redirect www → apex). In Cloudflare DNS set those records to **DNS only** (grey cloud), as Vercel asks.
4. **Scheduled jobs** (`vercel.json`): stock release every 15 minutes and abandoned-bag reminders hourly. The 15-minute schedule needs the **Vercel Pro** plan; on Hobby, change it to once a day (`0 3 * * *`) — unpaid bank-transfer orders then release their stock up to a day later.

## 3. Cloudflare R2 (images)

1. Create two buckets: `oneplush-media` (public) and `oneplush-incoming` (private).
2. `oneplush-media` → Settings → Custom Domains → the address in `MEDIA_PUBLIC_URL` (`lib/config/app.ts`): `oneplush-media.tenxcreative.com` while testing. **At launch:** connect `media.oneplush.lk` and change `MEDIA_PUBLIC_URL` to it. Add a Cache Rule: cache everything, edge TTL 1 year (file names never change).
3. `oneplush-incoming` → Settings → CORS: allow `PUT` from `https://oneplush.lk`, header `Content-Type`. Add a lifecycle rule to delete objects after 1 day.
4. Create the API token (step 1 table) and fill the `R2_*` variables. Details: [IMAGE-GUIDE.md](IMAGE-GUIDE.md).

## 4. Email (Resend, or Gmail for now)

1. Resend → Domains → add `oneplush.lk`, then add the DNS records it shows in Cloudflare (SPF, DKIM, and the suggested DMARC).
2. Create an API key with "Sending access" → `RESEND_API_KEY`.
3. Make sure `hello@oneplush.lk` can receive mail (Cloudflare Email Routing or your mail host) — customers reply to it.

## 5. PayHere

1. Merchant account → Settings → Domains & Credentials → **add `oneplush.lk`** and wait for approval. The Merchant Secret is per domain.
2. Test first on a Vercel **Preview** deployment with the sandbox merchant's ID and secret (it uses sandbox.payhere.lk by itself).
3. Notify URL is `https://oneplush.lk/api/payhere/notify` — it is sent with every payment; nothing to configure on PayHere's side. It must be reachable from the internet (it is, on Vercel).
4. Put the live Merchant ID and Secret in Vercel's **Production** variables, then place one small real order and refund it.
5. Admin → Settings → Payments: switch PayHere on.

## 6. First start

```powershell
npm run seed
```

Run once against the live database (with `SEED_SUPERADMIN_*` set). Then:

1. Sign in at `/admin/login`, change the temporary password, and remove `SEED_SUPERADMIN_*` from Vercel.
2. Admin → Settings: store details, bank details, COD limit and fee, gift wrap price, VAT number, invoice footer, SEO share picture.
3. Admin → Delivery rates: the real Pronto Lanka fee per district.
4. Admin → Staff: invite the team (each gets an email link; invitations last 72 hours).
5. Replace the demo products, brands and pictures with the real ones, or delete them.

## 7. Security switches already on

- Content-Security-Policy, HSTS (2 years, preload), no framing, no MIME sniffing (`next.config.ts`).
  Scripts may come only from the site itself, Turnstile, and (after consent) Google Analytics / Meta.
- The policy allows inline scripts without nonces. Per-request nonces would make every page render on each visit
  and turn off Next's pre-built pages (its CSP guide says nonces are incompatible with them), which would clearly
  slow the store down. Everything else (images, connections, frames, form targets) is limited to the exact hosts above.
- Sign-in: password + emailed 6-digit code for staff **and** customers; lockouts, rate limits, breached-password check.
- Admin: role-based permissions, activity log of every change, sign-in events, optional IP allowlist.

## 8. Checks before launch

```powershell
npm run typecheck
```

```powershell
npm run lint
```

```powershell
npm test
```

```powershell
npm run test:e2e
```

```powershell
npm run build
```

`npm run test:e2e` starts its own server on port 3100 against a separate database (`oneplush_e2e`), so stop `npm run dev` first (Next allows one dev server per folder). It uses the Microsoft Edge installed on Windows.
