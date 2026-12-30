# Image guide — upload points, ratios and R2 setup

> Source of truth: `lib/media/slots.ts`. Every uploader in the admin shows the same
> ratio, sizes and tips as this table. Change the ratio there and it changes everywhere.

## Every upload point

| Upload point                     | Where it shows                                                        | Ratio                                         | Recommended (px) | Minimum (px) | Cropping     | Stored up to | R2 folder     |
| -------------------------------- | --------------------------------------------------------------------- | --------------------------------------------- | ---------------- | ------------ | ------------ | ------------ | ------------- |
| **Product gallery image**        | Product cards, product page gallery, cart, search results             | **4:5 portrait**                              | 1600 × 2000      | 1080 × 1350  | Centre-crop  | 1920px · q85 | `products/`   |
| **Shade swatch**                 | Round shade selector on the product page and cards                    | **1:1 square**                                | 400 × 400        | 160 × 160    | Centre-crop  | 384px · q80  | `swatches/`   |
| **Home hero — desktop & tablet** | Full-width home page hero on screens 768px and wider                  | **16:9 landscape**                            | 2400 × 1350      | 1920 × 1080  | Centre-crop  | 1920px · q85 | `hero/`       |
| **Home hero — phone**            | Home page hero on phones (under 768px)                                | **4:5 portrait**                              | 1080 × 1350      | 828 × 1035   | Centre-crop  | 1080px · q85 | `hero/`       |
| **Category tile**                | “Shop by category” tiles on the home page                             | **3:4 portrait**                              | 1200 × 1600      | 828 × 1104   | Centre-crop  | 1080px · q80 | `categories/` |
| **Category page banner**         | Wide banner at the top of a category listing page                     | **21:9 wide**                                 | 2400 × 1029      | 1920 × 823   | Centre-crop  | 1920px · q80 | `categories/` |
| **Brand logo**                   | Brand marquee, Brands A–Z, brand page header                          | **Any shape — not cropped (fits inside 5:2)** | 1000 × 400       | 400 × 160    | Fit, no crop | 640px · q90  | `brands/`     |
| **Brand page banner**            | Wide banner at the top of a brand page                                | **21:9 wide**                                 | 2400 × 1029      | 1920 × 823   | Centre-crop  | 1920px · q80 | `brands/`     |
| **Promotion banner**             | Offers page and in-page promotion banners                             | **3:1 wide**                                  | 2400 × 800       | 1440 × 480   | Centre-crop  | 1920px · q80 | `promotions/` |
| **Flash sale banner**            | Picture beside the countdown in the home page flash sale              | **4:3 landscape**                             | 1600 × 1200      | 1080 × 810   | Centre-crop  | 1440px · q80 | `promotions/` |
| **Mega-menu promo card**         | Feature card on the right of the desktop mega menu                    | **3:2 landscape**                             | 1200 × 800       | 828 × 552    | Centre-crop  | 1080px · q80 | `promotions/` |
| **Editorial image**              | “The Ritual Edit” block and editorial sections on the home page       | **4:5 portrait**                              | 1600 × 2000      | 1080 × 1350  | Centre-crop  | 1440px · q80 | `editorial/`  |
| **Journal post cover**           | Journal / Ritual Edit article cover and article cards                 | **3:2 landscape**                             | 2100 × 1400      | 1440 × 960   | Centre-crop  | 1920px · q80 | `journal/`    |
| **Review photo**                 | Customer photos on product reviews (shown after moderation)           | **Any shape — not cropped**                   | 1600 × 1600      | 640 × 640    | Fit, no crop | 1440px · q80 | `reviews/`    |
| **Social share image**           | Preview when a page is shared on WhatsApp, Facebook, X …              | **1.91:1 (1200 × 630)**                       | 1200 × 630       | 1200 × 630   | Centre-crop  | 1440px · q85 | `seo/`        |
| **Hero video poster**            | Still frame shown before the hero video plays (and when video is off) | **16:9 landscape**                            | 1920 × 1080      | 1440 × 810   | Centre-crop  | 1920px · q80 | `hero/`       |

**Accepted files:** JPG, PNG, WebP (and AVIF). Max 20 MB (a warning appears over 10 MB).
**Not accepted:** SVG (can hide scripts), GIF / animated images, HEIC (export iPhone photos as JPG).

### What happens to an upload

1. The browser checks type, size and ratio instantly and shows a **crop preview** at the slot's ratio.
2. The file goes straight to the bucket's **`incoming/`** folder (random name, blocked on the public address) using a 5-minute presigned URL.
   The URL is signed for that exact size and type.
3. The server reads the file's real bytes with Sharp (not the file name):
   - Rotates it per EXIF.
   - **Strips all metadata, including GPS location.**
   - Converts it to sRGB.
   - Centre-crops it to the slot ratio (or fits it, for logos and reviews).
4. Sharp writes **WebP** copies at the widths below, plus a tiny blur placeholder.
5. Those copies are published to the public bucket at `{folder}/{hash}/w{width}.webp`, cached for a year (`immutable`).
   The raw original is deleted.
6. The same image uploaded twice is stored once, because the key is a hash of its content.

Variant widths: **128 · 384 · 640 · 828 · 1080 · 1440 · 1920** (only those up to the slot's maximum and the image's own width).

### How images are served (zero Vercel image usage)

`<MediaImage asset={…} sizes="…" />` (`components/media/media-image.tsx`) wraps `next/image` with a custom loader.

- The browser picks a width from `sizes`.
- The loader rewrites the URL to the closest pre-made variant, for example `…/w828.webp`.
- Cloudflare serves it from cache.

Vercel's optimiser is never used for R2 images. That is why `remotePatterns` is empty in `next.config.ts`.

Rules (12A):

- Always pass a `sizes` that matches the layout.
- Use `lcp` on **one** image per page: the first hero slide or the product's main photo.
- Logos and icons use `unoptimized`.

### Tips for the client's photographer

- Product photos: plain background, product centred, about 10% margin on every side, same lighting for every product.
- Hero images: keep faces and text-free space in the **middle** of the frame. Upload a separate 4:5 mobile image so phones don't crop the subject.
- Don't put text inside images. Headlines are typed in the admin so they stay sharp, translatable and searchable.

## Cloudflare R2 setup (one-time)

One bucket, `oneplush-media`. Finished WebP pictures are public; raw uploads go to its `incoming/` folder,
are deleted as soon as they are processed, and that folder is blocked on the public address.

1. **Bucket:** create `oneplush-media`.
   - Settings → Custom Domains → connect both `oneplush-media.tenxcreative.com` (dev site and local development)
     and `media.oneplush.lk` (live shop). The code picks one from the site address (`MEDIA_PUBLIC_URL` in
     `lib/config/app.ts`); both show the same pictures.
   - Leave the r2.dev public URL **off**.
2. **Lifecycle rule — optional** (Settings → Object lifecycle rules → Add rule). Raw uploads are already deleted
   right after processing; this only removes one left behind by a crash:
   - Name `delete-raw-uploads`, prefix **`incoming/`**, delete objects **1 day** after upload.
   - The prefix matters: without it the rule would delete the finished pictures too.
3. **CORS** (Settings → CORS Policy). The admin's browser PUTs files directly; paste [r2-cors.json](r2-cors.json):

   ```json
   [
     {
       "AllowedOrigins": [
         "https://oneplush.lk",
         "https://www.oneplush.lk",
         "https://oneplushlive.tenxcreative.com",
         "http://localhost:3000"
       ],
       "AllowedMethods": ["PUT"],
       "AllowedHeaders": ["content-type"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```

   Remove `localhost` and the tenxcreative.com address once development is finished.

4. **Block raw uploads on the public address — optional hardening.** Raw files exist for seconds under random
   32-character names, so this is not required (the domain's zone → Security → WAF → Custom rules → Create rule):
   - Name `block-raw-uploads`. When: _Hostname_ equals the pictures address **and** _URI Path_ starts with `/incoming/`.
   - Action: **Block**.
5. **API token:** R2 → Manage API tokens → _Object Read & Write_, applied to `oneplush-media`.
   Put the values in `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY`.
6. **Cache rule** (the domain's zone → Caching → Cache Rules):
   - Condition: hostname equals the pictures address.
   - Action: _Eligible for cache_, Edge TTL = respect origin. Origin already sends `max-age=31536000, immutable`.
7. Put the three `R2_*` keys in Vercel too. With them the site uses R2 by itself; the bucket name is in `lib/config/app.ts`.

## Local development without R2

To try the whole flow on your own machine:

1. Leave the `R2_*` keys empty in `.env` (nothing else to set).
2. Open **/dev/uploads**.

Files are written to `.media/` (git-ignored) and served by `/dev-media/…`. Both routes return 404 in production.

Uploads require a signed-in staff member with two-step verification and the `media:upload` permission. Sign in at `/admin/login` first; the upload API checks the admin session, role and origin on every request.
