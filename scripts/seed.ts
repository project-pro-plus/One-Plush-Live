/**
 * Seed the database with store defaults and the demo catalogue.
 *
 *   npm run seed              insert anything missing (safe to run again; never overwrites admin edits)
 *   npm run seed -- --update  also overwrite demo catalogue documents with the values in seed-data.ts
 *   npm run seed -- --dry-run validate every document without a database
 *
 * Reads MONGODB_URI (and SEED_SUPERADMIN_*) from .env.
 */
import mongoose, { Types, trusted, type Document, type Model } from "mongoose";
import { hash } from "@node-rs/argon2";
import { slugify } from "@/lib/admin/fields";
import { baseFrom } from "@/lib/catalog/variant-base";
import { dbName } from "@/lib/config/app";
import { getSiteSettings } from "@/lib/config/site";
import {
  Attribute,
  Banner,
  Brand,
  Category,
  Coupon,
  DeliveryZone,
  Page,
  Product,
  Promotion,
  Setting,
  User,
} from "@/models";
import { SL_DISTRICTS } from "@/models/_shared";
import { PRODUCT_SEARCH_INDEX } from "@/lib/catalog/search-index";
import { BRANDS, CATEGORY_TREE, DELIVERY_RATES, DEMO_COPY, DISTRICT_PROVINCE, PAGES, PRODUCTS } from "./seed-data";

const DRY = process.argv.includes("--dry-run");
const UPDATE = process.argv.includes("--update");
const rs = (rupees: number) => Math.round(rupees * 100);
const stats = { created: 0, updated: 0, kept: 0 };

/**
 * Insert-if-missing (or update with --update). Uses doc.save() so schema
 * validators and pre-hooks run. Dry run: validates in memory only.
 */
async function upsert<T>(
  model: Model<T>,
  filter: Record<string, unknown>,
  data: Record<string, unknown>,
  opts: { update?: boolean } = {},
) {
  if (DRY) {
    const doc = new model({ ...filter, ...data }) as unknown as Document;
    try {
      await doc.validate(); // runs validators and pre("validate") hooks, no database needed
    } catch (err) {
      throw new Error(`${model.modelName} ${JSON.stringify(filter)}: ${err instanceof Error ? err.message : err}`);
    }
    stats.created++;
    return doc as unknown as T & Document;
  }
  const existing = (await model.findOne(filter)) as (T & Document) | null;
  if (existing) {
    if (opts.update ?? UPDATE) {
      existing.set(data);
      await existing.save();
      stats.updated++;
    } else stats.kept++;
    return existing;
  }
  const created = (await new model({ ...filter, ...data }).save()) as unknown as T & Document;
  stats.created++;
  return created;
}

async function seedSettings() {
  const s = getSiteSettings();
  await upsert(
    Setting,
    { _id: "store" },
    {
      store: {
        name: s.name,
        domain: s.domain,
        email: s.email,
        phoneDisplay: s.phone.display,
        phoneE164: s.phone.e164,
        whatsapp: s.phone.whatsapp,
        address: s.location.address ?? undefined,
        mapUrl: s.location.mapUrl,
        hours: s.location.hours,
        social: s.social,
      },
      branding: { tagline: s.tagline, heritageShort: s.heritage.short, heritageLong: s.heritage.long },
      announcements: s.announcements.map((a) => ({ ...a, active: true })),
      currency: "LKR",
      tax: { vatPercent: 0, pricesIncludeVat: true },
      payments: {
        payhere: { enabled: true, mode: "sandbox" },
        cod: { enabled: false, feeCents: 0 },
        bankTransfer: { enabled: false },
      },
      delivery: {
        freeThresholdCents: rs(s.freeDeliveryThreshold),
        readyToDispatchDays: s.readyToDispatchDays,
        preOrderEtaDays: s.preOrderEtaWorkingDays,
        courierName: "Pronto Lanka",
      },
      invoice: {
        printerWidth: "80mm",
        footerText: "Thank you for shopping with ONE PLUSH",
        returnPolicyLine: "Unopened items may be returned within 7 days.",
      },
      seo: {
        defaultTitle: "ONE PLUSH — Luxury Beauty in Sri Lanka",
        defaultDescription: "Authentic luxury skincare, makeup and fragrance, delivered island-wide.",
      },
    },
  );
}

async function seedCategories() {
  const byPath = new Map<string, Types.ObjectId>();
  let position = 0;
  for (const top of CATEGORY_TREE) {
    const parent = await upsert(
      Category,
      { path: top.slug },
      { name: top.name, slug: top.slug, parent: null, ancestors: [], level: 0, position: position++ },
    );
    const parentId = parent._id as Types.ObjectId;
    byPath.set(top.slug, parentId);
    let childPos = 0;
    for (const child of top.children ?? []) {
      const path = `${top.slug}/${child.slug}`;
      const doc = await upsert(
        Category,
        { path },
        {
          name: child.name,
          slug: child.slug,
          parent: parentId,
          ancestors: [{ _id: parentId, name: top.name, slug: top.slug, path: top.slug }],
          level: 1,
          position: childPos++,
        },
      );
      byPath.set(path, doc._id as Types.ObjectId);
    }
  }
  return byPath;
}

async function seedBrands() {
  const bySlug = new Map<string, { id: Types.ObjectId; name: string; country: string }>();
  for (const [i, b] of BRANDS.entries()) {
    const doc = await upsert(
      Brand,
      { slug: b.slug },
      { name: b.name, origin: b.origin, country: b.country, featured: b.featured, position: i },
    );
    bySlug.set(b.slug, { id: doc._id as Types.ObjectId, name: b.name, country: b.country });
  }
  return bySlug;
}

async function seedAttributes() {
  const attrs = [
    { key: "skin-type", name: "Skin type", values: ["all", "normal", "dry", "oily", "combination", "sensitive"] },
    {
      key: "concern",
      name: "Concern",
      values: ["dryness", "dullness", "dark-spots", "blemishes", "pores", "fine-lines", "firmness", "redness"],
    },
    { key: "finish", name: "Finish", values: ["matte", "dewy", "radiant", "gloss"] },
    { key: "preference", name: "Preference", values: ["vegan", "cruelty-free", "fragrance-free"] },
  ];
  for (const [i, a] of attrs.entries()) {
    await upsert(
      Attribute,
      { key: a.key },
      {
        name: a.name,
        position: i,
        values: a.values.map((value) => ({
          value,
          label: value.replace(/-/g, " ").replace(/^\w/, (c) => c.toUpperCase()),
        })),
      },
    );
  }
  const variants = PRODUCTS.flatMap((p) => p.variants);
  const sizes = new Map(variants.flatMap((v) => (v.size ? [[slugify(v.size), v.size] as const] : [])));
  const colors = new Map(variants.flatMap((v) => (v.color ? [[slugify(v.color.name), v.color] as const] : [])));
  await upsert(
    Attribute,
    { key: "size" },
    { name: "Size", kind: "variant", position: 4, values: [...sizes].map(([value, label]) => ({ value, label })) },
  );
  await upsert(
    Attribute,
    { key: "color" },
    {
      name: "Color",
      kind: "variant",
      position: 5,
      values: [...colors].map(([value, c]) => ({ value, label: c.name, hex: c.hex })),
    },
  );
}

async function seedProducts(
  categories: Map<string, Types.ObjectId>,
  brands: Map<string, { id: Types.ObjectId; name: string; country: string }>,
) {
  const ids = new Map<string, { id: Types.ObjectId; variantId: Types.ObjectId }>();
  for (const p of PRODUCTS) {
    const brand = brands.get(p.brand);
    const leaf = categories.get(p.category);
    const topPath = p.category.split("/")[0];
    const top = categories.get(topPath);
    if (!brand || !leaf || !top) throw new Error(`Product ${p.slug}: unknown brand or category`);
    const doc = await upsert(
      Product,
      { slug: p.slug },
      {
        title: p.title,
        brand: brand.id,
        brandName: brand.name,
        categories: [top, leaf],
        primaryCategory: leaf,
        categoryPaths: [topPath, p.category],
        // Korean houses are always findable as "k-beauty" (menu link + search).
        tags: [...new Set([...(p.tags ?? []), ...(brand.country === "South Korea" ? ["k-beauty"] : [])])],
        shortDescription: p.short,
        ...(() => {
          const copy = DEMO_COPY[topPath];
          return copy
            ? {
                description: copy.description(p.title, brand.name),
                howToUse: copy.howToUse,
                ingredients: copy.ingredients,
                benefits: copy.benefits,
              }
            : {};
        })(),
        availability: p.availability ?? "ready",
        preOrderEtaDays: p.availability === "preorder" ? getSiteSettings().preOrderEtaWorkingDays : undefined,
        attributes: p.attributes ?? {},
        flags: { featured: false, bestSeller: false, newArrival: false, ...p.flags },
        status: "active",
        base: baseFrom(
          p.variants.map((v, i) => ({
            priceCents: rs(v.price),
            compareAtCents: v.compareAt ? rs(v.compareAt) : undefined,
            size: v.size,
            color: v.color,
            isDefault: i === 0,
          })),
        ),
        variants: p.variants.map((v, i) => ({
          sku: v.sku,
          color: v.color,
          size: v.size,
          priceCents: rs(v.price),
          compareAtCents: v.compareAt ? rs(v.compareAt) : undefined,
          stock: v.stock,
          position: i,
          isDefault: i === 0,
        })),
      },
    );
    const product = doc as unknown as { _id: Types.ObjectId; variants: { _id: Types.ObjectId }[] };
    ids.set(p.slug, { id: product._id, variantId: product.variants[0]._id });
  }
  return ids;
}

async function seedPromotions(
  categories: Map<string, Types.ObjectId>,
  products: Map<string, { id: Types.ObjectId; variantId: Types.ObjectId }>,
) {
  const year = 2026;
  await upsert(
    Promotion,
    { name: "Festive Fragrance Flash Sale" },
    {
      kind: "flash_sale",
      active: false, // samples: switch on in Admin → Promotions when wanted
      startsAt: new Date(`${year}-12-01T00:00:00+05:30`),
      endsAt: new Date(`${year}-12-31T23:59:59+05:30`),
      priority: 10,
      scope: { allProducts: false, categories: [categories.get("fragrance")] },
      discount: { type: "percent", value: 25 },
      showCountdown: true,
      banner: { title: "Festive Fragrance Flash Sale", subtitle: "25% off all fragrance", href: "/c/fragrance" },
    },
  );
  await upsert(
    Promotion,
    { name: "Spend Rs. 20,000, save 10%" },
    {
      kind: "tiered",
      active: false,
      startsAt: new Date(`${year}-12-01T00:00:00+05:30`),
      endsAt: new Date(`${year + 1}-01-31T23:59:59+05:30`),
      priority: 5,
      tiers: [{ minSubtotalCents: rs(20000), percent: 10 }],
    },
  );
  const gift = products.get("sol-de-janeiro-cheirosa-40-mini");
  await upsert(
    Promotion,
    { name: "Free Cheirosa 40 mini over Rs. 25,000" },
    {
      kind: "gift_with_purchase",
      active: false,
      startsAt: new Date(`${year}-12-01T00:00:00+05:30`),
      endsAt: new Date(`${year + 1}-01-31T23:59:59+05:30`),
      priority: 1,
      combinable: true,
      gift: { thresholdCents: rs(25000), product: gift?.id, variantId: gift?.variantId },
    },
  );
  await upsert(
    Coupon,
    { code: "WELCOME10" },
    {
      description: "10% off your first order",
      type: "percent",
      value: 10,
      maxDiscountCents: rs(3000),
      firstOrderOnly: true,
      usageLimitPerCustomer: 1,
      active: false,
    },
  );
}

async function seedDeliveryZones() {
  const r = DELIVERY_RATES;
  for (const district of SL_DISTRICTS) {
    const zone =
      district === "Colombo" ? "colombo" : district === "Gampaha" || district === "Kalutara" ? "suburbs" : "outstation";
    const rate = r[zone];
    await upsert(
      DeliveryZone,
      { district },
      {
        province: DISTRICT_PROVINCE[district],
        zone,
        standard: {
          baseCents: rs(rate.base),
          baseWeightGrams: 1000,
          perExtraKgCents: rs(r.perExtraKg),
          etaDays: rate.eta,
        },
        express:
          zone === "colombo"
            ? { available: true, surchargeCents: rs(r.expressColombo.surcharge), etaDays: r.expressColombo.eta }
            : { available: false, surchargeCents: 0 },
        codAvailable: true,
      },
      { update: false }, // rates are the shop's own: --update must not reset them
    );
  }
}

async function seedContent() {
  // Pages start as drafts: the store shows the built-in text (lib/content/default-pages.ts)
  // and Admin → Content → Pages is view only, so change the text there in the code.
  if (!DRY) {
    // The old "pre-order" page clashed with the /pre-order product listing.
    if (!(await Page.exists({ slug: "pre-orders" })))
      await Page.updateOne(
        { slug: "pre-order", status: "draft" },
        { $set: { slug: "pre-orders", title: "How pre-orders work" } },
      );
    else await Page.deleteOne({ slug: "pre-order", status: "draft" });
  }
  for (const p of PAGES) {
    await upsert(
      Page,
      { slug: p.slug },
      { title: p.title, body: "<p>Content to be supplied by ONE PLUSH.</p>", status: "draft" },
    );
  }
  // Hero slides matching the home page's built-in designs, ready for real photos in the admin.
  const s = getSiteSettings();
  const slides = [
    {
      name: "Hero — Tagline",
      eyebrow: "Authentic imported beauty",
      title: s.tagline.replace("Nature’s Finest", "Nature’s *Finest*"),
      body: "Authentic skincare, makeup and fragrance from the world’s most-loved houses — chosen by hand, delivered across Sri Lanka.",
      ctas: [
        { label: "Shop Best Sellers", href: "/best-sellers" },
        { label: "Explore Brands", href: "/brands" },
      ],
    },
    {
      name: "Hero — Festive",
      eyebrow: "The Festive Edit",
      title: "Gifts, *wrapped* in intention.",
      body: "Fragrance, lip sets and treasured minis — gift-wrapped by hand with a personal note, on request at checkout.",
      ctas: [
        { label: "Shop Gifts & Sets", href: "/c/gifts-sets" },
        { label: "View Offers", href: "/offers" },
      ],
    },
    {
      name: "Hero — Pre-order",
      eyebrow: "Pre-Order",
      title: "The world’s newest launches, *sourced* for you.",
      body: `Reserve the latest releases before they arrive. Imported to order and delivered in around ${s.preOrderEtaWorkingDays} working days.`,
      ctas: [
        { label: "Shop Pre-Order", href: "/pre-order" },
        { label: "How It Works", href: "/pre-orders" },
      ],
    },
  ];
  if (!DRY) {
    // Earlier seeds made plainer placeholder slides; remove them if nobody has added a picture.
    await Banner.deleteMany({
      placement: "hero",
      name: trusted({ $in: ["Hero 1 — Tagline", "Hero 2 — Pre-order", "Hero 3 — Festive"] }),
      "imageDesktop.key": trusted({ $exists: false }),
    });
  }
  for (const [i, slide] of slides.entries()) {
    await upsert(Banner, { placement: "hero", name: slide.name }, { ...slide, position: i, active: true });
  }
}

async function seedSuperAdmin() {
  const email = process.env.SEED_SUPERADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_SUPERADMIN_PASSWORD;
  if (!email || !password) {
    console.log("· Super admin: skipped (set SEED_SUPERADMIN_EMAIL and SEED_SUPERADMIN_PASSWORD)");
    return;
  }
  if (password.length < 12) throw new Error("SEED_SUPERADMIN_PASSWORD must be at least 12 characters.");
  const passwordHash = DRY
    ? "$argon2id$dry-run"
    : await hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
  // Never overwrite an existing account (and its password) on re-runs.
  await upsert(
    User,
    { email },
    {
      role: "super_admin",
      firstName: "Store",
      lastName: "Owner",
      passwordHash,
      mustChangePassword: true,
      emailVerified: true,
      emailVerifiedAt: new Date(),
    },
    { update: false },
  );
  console.log(`· Super admin: ${email} (sign-in code goes to this email; must change password on first sign-in)`);
}

/** Creates (or updates) the Atlas Search index. Skipped on non-Atlas MongoDB. */
async function ensureSearchIndex() {
  const col = mongoose.connection.db!.collection("products");
  try {
    const existing = (await col.listSearchIndexes(PRODUCT_SEARCH_INDEX.name).toArray()) as {
      status?: string;
      latestDefinition?: unknown;
    }[];
    const definition = JSON.parse(JSON.stringify(PRODUCT_SEARCH_INDEX.definition));
    if (!existing.length) {
      await col.createSearchIndex({ name: PRODUCT_SEARCH_INDEX.name, definition });
      console.log(`· Atlas Search index "${PRODUCT_SEARCH_INDEX.name}" created (builds in the background)`);
    } else if (JSON.stringify(existing[0].latestDefinition) !== JSON.stringify(definition)) {
      await col.updateSearchIndex(PRODUCT_SEARCH_INDEX.name, definition);
      console.log(`· Atlas Search index "${PRODUCT_SEARCH_INDEX.name}" updated`);
    } else {
      console.log(`· Atlas Search index "${PRODUCT_SEARCH_INDEX.name}": ${existing[0].status}`);
    }
  } catch (err) {
    console.log(
      `· Atlas Search index skipped (${err instanceof Error ? err.message.slice(0, 120) : err}) — search uses the fallback matcher`,
    );
  }
}

async function main() {
  if (!DRY) {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error("MONGODB_URI is not set. Add it to .env, or run with --dry-run.");
    mongoose.set("strictQuery", true);
    await mongoose.connect(uri, { dbName: dbName(), serverSelectionTimeoutMS: 10_000 });
    await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  }
  console.log(DRY ? "Dry run — validating seed documents (no database)…" : "Seeding…");

  await seedSettings();
  const categories = await seedCategories();
  const brands = await seedBrands();
  await seedAttributes();
  const products = await seedProducts(categories, brands);
  await seedPromotions(categories, products);
  await seedDeliveryZones();
  await seedContent();
  await seedSuperAdmin();
  if (!DRY) await ensureSearchIndex();

  console.log(
    `✓ ${categories.size} categories · ${brands.size} brands · ${products.size} products · 3 promotions + WELCOME10 · ${SL_DISTRICTS.length} delivery zones · ${PAGES.length} pages`,
  );
  console.log(
    DRY
      ? `✓ ${stats.created} documents valid`
      : `✓ created ${stats.created} · updated ${stats.updated} · unchanged ${stats.kept}`,
  );
}

main()
  .catch((err) => {
    console.error("✗ Seed failed:", err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => (DRY ? undefined : mongoose.disconnect()));
