/**
 * Demo catalogue + store defaults for `npm run seed`.
 * Prices are written in RUPEES here for readability; the seed converts to cents.
 * All product data is DEMO content — replace with the client's real catalogue.
 */

export const CATEGORY_TREE: { name: string; slug: string; children?: { name: string; slug: string }[] }[] = [
  {
    name: "Skincare",
    slug: "skincare",
    children: [
      { name: "Cleansers", slug: "cleansers" },
      { name: "Toners & Essences", slug: "toners" },
      { name: "Serums", slug: "serums" },
      { name: "Moisturisers", slug: "moisturisers" },
      { name: "Masks", slug: "masks" },
      { name: "Eye Care", slug: "eye-care" },
      { name: "Sun Care", slug: "sun-care" },
    ],
  },
  {
    name: "Makeup",
    slug: "makeup",
    children: [
      { name: "Face", slug: "face" },
      { name: "Eyes", slug: "eyes" },
      { name: "Lips", slug: "lips" },
      { name: "Cheeks", slug: "cheeks" },
      { name: "Brushes", slug: "brushes" },
    ],
  },
  {
    name: "Fragrance",
    slug: "fragrance",
    children: [
      { name: "Women", slug: "women" },
      { name: "Men", slug: "men" },
      { name: "Unisex", slug: "unisex" },
      { name: "Minis & Travel", slug: "minis" },
    ],
  },
  {
    name: "Hair",
    slug: "hair",
    children: [
      { name: "Shampoo & Conditioner", slug: "shampoo-conditioner" },
      { name: "Treatments", slug: "treatments" },
      { name: "Styling", slug: "styling" },
      { name: "Tools", slug: "tools" },
    ],
  },
  {
    name: "Bath & Body",
    slug: "body",
    children: [
      { name: "Body Wash", slug: "body-wash" },
      { name: "Moisturisers", slug: "moisturisers" },
      { name: "Body Mists", slug: "mists" },
      { name: "Hand Care", slug: "hand-care" },
    ],
  },
  { name: "Tools & Accessories", slug: "tools-accessories" },
  { name: "Gifts & Sets", slug: "gifts-sets" },
];

export const BRANDS = [
  { slug: "rhode", name: "Rhode", origin: "Los Angeles", country: "United States", featured: true },
  { slug: "rare-beauty", name: "Rare Beauty", origin: "Los Angeles", country: "United States", featured: true },
  { slug: "charlotte-tilbury", name: "Charlotte Tilbury", origin: "London", country: "United Kingdom", featured: true },
  { slug: "sephora-collection", name: "Sephora Collection", origin: "Paris", country: "France", featured: true },
  { slug: "kerastase", name: "Kérastase", origin: "Paris", country: "France", featured: true },
  { slug: "sol-de-janeiro", name: "Sol de Janeiro", origin: "Rio de Janeiro", country: "Brazil", featured: true },
  { slug: "kayali", name: "Kayali", origin: "Dubai", country: "United Arab Emirates", featured: true },
  { slug: "the-ordinary", name: "The Ordinary", origin: "Toronto", country: "Canada", featured: true },
  { slug: "huda-beauty", name: "Huda Beauty", origin: "Dubai", country: "United Arab Emirates", featured: true },
  { slug: "biodance", name: "Biodance", origin: "Seoul", country: "South Korea", featured: true },
  { slug: "mac-cosmetics", name: "MAC Cosmetics", origin: "Toronto", country: "Canada", featured: true },
  { slug: "torriden", name: "Torriden", origin: "Seoul", country: "South Korea", featured: true },
  { slug: "summer-fridays", name: "Summer Fridays", origin: "Los Angeles", country: "United States", featured: true },
  { slug: "laneige", name: "Laneige", origin: "Seoul", country: "South Korea", featured: true },
  { slug: "carolina-herrera", name: "Carolina Herrera", origin: "New York", country: "United States", featured: true },
  { slug: "dr-jart", name: "Dr. Jart+", origin: "Seoul", country: "South Korea", featured: false },
  { slug: "drunk-elephant", name: "Drunk Elephant", origin: "Houston", country: "United States", featured: false },
  { slug: "fenty-beauty", name: "Fenty Beauty", origin: "Los Angeles", country: "United States", featured: false },
  { slug: "glow-recipe", name: "Glow Recipe", origin: "New York", country: "United States", featured: false },
];

export type SeedVariant = {
  sku: string;
  size?: string;
  color?: { name: string; hex: string };
  price: number;
  compareAt?: number;
  stock: number;
};

export type SeedProduct = {
  slug: string;
  title: string;
  brand: string;
  category: string; // leaf category path
  short: string;
  availability?: "ready" | "preorder";
  flags?: { featured?: boolean; bestSeller?: boolean; newArrival?: boolean };
  tags?: string[];
  attributes?: { skinTypes?: string[]; concerns?: string[]; finish?: string[]; preferences?: string[] };
  variants: SeedVariant[];
};

const v = (sku: string, price: number, stock: number, extra: Partial<SeedVariant> = {}): SeedVariant => ({
  sku,
  price,
  stock,
  ...extra,
});

export const PRODUCTS: SeedProduct[] = [
  // ── Skincare ──
  {
    slug: "laneige-lip-sleeping-mask-berry",
    title: "Lip Sleeping Mask — Berry",
    brand: "laneige",
    category: "skincare/masks",
    short: "An overnight leave-on lip mask that soothes and moisturises for softer lips by morning.",
    flags: { bestSeller: true, featured: true },
    tags: ["lip care", "k-beauty", "overnight"],
    attributes: { concerns: ["dryness"] },
    variants: [v("LNG-LSM-BER-20", 7900, 24, { size: "20 g" }), v("LNG-LSM-BER-08", 3900, 12, { size: "8 g (mini)" })],
  },
  {
    slug: "laneige-water-bank-blue-hyaluronic-cream",
    title: "Water Bank Blue Hyaluronic Cream",
    brand: "laneige",
    category: "skincare/moisturisers",
    short: "A lightweight gel-cream with blue hyaluronic acid for long-lasting hydration.",
    flags: { newArrival: true },
    attributes: { skinTypes: ["normal", "dry", "combination"], concerns: ["dryness"] },
    variants: [v("LNG-WBC-50", 13900, 9, { size: "50 ml" })],
  },
  {
    slug: "drunk-elephant-protini-polypeptide-cream",
    title: "Protini Polypeptide Cream",
    brand: "drunk-elephant",
    category: "skincare/moisturisers",
    short: "A protein moisturiser with signal peptides for firmer, smoother-looking skin.",
    flags: { bestSeller: true },
    attributes: { skinTypes: ["all"], concerns: ["fine-lines", "firmness"], preferences: ["fragrance-free"] },
    variants: [v("DE-PRO-50", 24500, 6, { size: "50 ml", compareAt: 27500 })],
  },
  {
    slug: "glow-recipe-watermelon-glow-niacinamide-dew-drops",
    title: "Watermelon Glow Niacinamide Dew Drops",
    brand: "glow-recipe",
    category: "skincare/serums",
    short: "A highlighting serum that hydrates and visibly reduces the look of hyperpigmentation.",
    flags: { bestSeller: true, newArrival: true },
    attributes: { concerns: ["dullness", "dark-spots"], preferences: ["vegan"] },
    variants: [v("GR-WDD-40", 15900, 14, { size: "40 ml" })],
  },
  {
    slug: "the-ordinary-niacinamide-10-zinc-1",
    title: "Niacinamide 10% + Zinc 1%",
    brand: "the-ordinary",
    category: "skincare/serums",
    short: "A high-strength vitamin and mineral blemish formula for clearer-looking skin.",
    flags: { bestSeller: true },
    attributes: { skinTypes: ["oily", "combination"], concerns: ["blemishes", "pores"], preferences: ["vegan"] },
    variants: [v("TO-NIA-30", 3900, 40, { size: "30 ml" }), v("TO-NIA-60", 6400, 18, { size: "60 ml" })],
  },
  {
    slug: "the-ordinary-hyaluronic-acid-2-b5",
    title: "Hyaluronic Acid 2% + B5",
    brand: "the-ordinary",
    category: "skincare/serums",
    short: "Multi-depth hydration with low, medium and high molecular weight hyaluronic acid.",
    attributes: { skinTypes: ["all"], concerns: ["dryness"], preferences: ["vegan", "fragrance-free"] },
    variants: [v("TO-HA-30", 3700, 32, { size: "30 ml" })],
  },
  {
    slug: "the-ordinary-squalane-cleanser",
    title: "Squalane Cleanser",
    brand: "the-ordinary",
    category: "skincare/cleansers",
    short: "A gentle, moisturising balm-to-oil cleanser that lifts makeup.",
    attributes: { skinTypes: ["dry", "sensitive"], preferences: ["vegan"] },
    variants: [v("TO-SQC-50", 4200, 20, { size: "50 ml" }), v("TO-SQC-150", 8900, 8, { size: "150 ml" })],
  },
  {
    slug: "dr-jart-cicapair-tiger-grass-color-correcting-treatment",
    title: "Cicapair Tiger Grass Color Correcting Treatment SPF 30",
    brand: "dr-jart",
    category: "skincare/sun-care",
    short: "A green-to-beige colour corrector that calms the look of redness with SPF 30.",
    attributes: { skinTypes: ["sensitive"], concerns: ["redness"] },
    variants: [v("DJ-CIC-50", 16500, 7, { size: "50 ml" })],
  },
  {
    slug: "dr-jart-ceramidin-skin-barrier-moisturizing-cream",
    title: "Ceramidin Skin Barrier Moisturizing Cream",
    brand: "dr-jart",
    category: "skincare/moisturisers",
    short: "A rich ceramide cream that strengthens the skin barrier.",
    availability: "preorder",
    attributes: { skinTypes: ["dry", "sensitive"], concerns: ["dryness"] },
    variants: [v("DJ-CER-50", 15900, 0, { size: "50 ml" })],
  },
  {
    slug: "glow-recipe-plum-plump-hyaluronic-eye-cream",
    title: "Plum Plump Hyaluronic Eye Cream",
    brand: "glow-recipe",
    category: "skincare/eye-care",
    short: "A cushiony eye cream that hydrates and smooths the look of fine lines.",
    attributes: { concerns: ["fine-lines", "dryness"], preferences: ["vegan"] },
    variants: [v("GR-PPE-15", 11500, 5, { size: "15 ml" })],
  },
  {
    slug: "glow-recipe-watermelon-pink-juice-moisturizer",
    title: "Watermelon Pink Juice Moisturizer",
    brand: "glow-recipe",
    category: "skincare/toners",
    short: "An oil-free, refreshing gel moisturiser for dewy skin.",
    attributes: { skinTypes: ["oily", "combination"], preferences: ["vegan"] },
    variants: [v("GR-PJM-50", 12900, 10, { size: "50 ml" })],
  },

  // ── Makeup ──
  {
    slug: "rare-beauty-soft-pinch-liquid-blush",
    title: "Soft Pinch Liquid Blush",
    brand: "rare-beauty",
    category: "makeup/cheeks",
    short: "A weightless, long-lasting liquid blush that blends and builds beautifully.",
    flags: { bestSeller: true, featured: true },
    attributes: { finish: ["dewy"], preferences: ["vegan", "cruelty-free"] },
    variants: [
      v("RB-SPB-JOY", 9900, 12, { color: { name: "Joy", hex: "#d4646a" } }),
      v("RB-SPB-HOP", 9900, 8, { color: { name: "Hope", hex: "#c77b6b" } }),
      v("RB-SPB-GRA", 9900, 0, { color: { name: "Grace", hex: "#a8474f" } }),
      v("RB-SPB-BLI", 9900, 6, { color: { name: "Bliss", hex: "#e0857a" } }),
    ],
  },
  {
    slug: "charlotte-tilbury-pillow-talk-lipstick",
    title: "Matte Revolution Lipstick — Pillow Talk",
    brand: "charlotte-tilbury",
    category: "makeup/lips",
    short: "The iconic nude-pink matte lipstick with a comfortable, long-wearing finish.",
    flags: { bestSeller: true, featured: true },
    attributes: { finish: ["matte"] },
    variants: [
      v("CT-MRL-PT", 12900, 15, { color: { name: "Pillow Talk", hex: "#b77a72" } }),
      v("CT-MRL-PTM", 12900, 9, { color: { name: "Pillow Talk Medium", hex: "#a1605a" } }),
      v("CT-MRL-WIP", 12900, 4, { color: { name: "Walk of No Shame", hex: "#8e3a3c" } }),
    ],
  },
  {
    slug: "charlotte-tilbury-airbrush-flawless-setting-spray",
    title: "Airbrush Flawless Setting Spray",
    brand: "charlotte-tilbury",
    category: "makeup/face",
    short: "A fine-mist setting spray that locks makeup in place for up to 16 hours.",
    flags: { newArrival: true },
    variants: [v("CT-AFS-100", 13900, 11, { size: "100 ml" }), v("CT-AFS-34", 6900, 7, { size: "34 ml (travel)" })],
  },
  {
    slug: "charlotte-tilbury-hollywood-flawless-filter",
    title: "Hollywood Flawless Filter",
    brand: "charlotte-tilbury",
    category: "makeup/face",
    short: "A complexion booster for a soft-focus, lit-from-within glow.",
    attributes: { finish: ["radiant"] },
    variants: [
      v("CT-HFF-2", 17900, 6, { color: { name: "2 Light", hex: "#e6c3a5" } }),
      v("CT-HFF-4", 17900, 8, { color: { name: "4 Medium", hex: "#c99a74" } }),
      v("CT-HFF-6", 17900, 3, { color: { name: "6 Deep", hex: "#8f5f43" } }),
    ],
  },
  {
    slug: "fenty-beauty-gloss-bomb",
    title: "Gloss Bomb Universal Lip Luminizer",
    brand: "fenty-beauty",
    category: "makeup/lips",
    short: "An explosive-shine lip gloss that flatters every skin tone.",
    flags: { bestSeller: true },
    attributes: { finish: ["gloss"], preferences: ["cruelty-free"] },
    variants: [
      v("FB-GB-FU", 7900, 20, { color: { name: "Fenty Glow", hex: "#c98d7c" } }),
      v("FB-GB-FS", 7900, 10, { color: { name: "Fu$$y", hex: "#d07a8b" } }),
      v("FB-GB-HOT", 7900, 5, { color: { name: "Hot Chocolit", hex: "#7c4a3c" } }),
    ],
  },
  {
    slug: "fenty-beauty-pro-filtr-soft-matte-foundation",
    title: "Pro Filt'r Soft Matte Longwear Foundation",
    brand: "fenty-beauty",
    category: "makeup/face",
    short: "A soft-matte, buildable foundation in an inclusive shade range.",
    availability: "preorder",
    attributes: { finish: ["matte"], skinTypes: ["oily", "combination"] },
    variants: [
      v("FB-PF-150", 13500, 0, { color: { name: "150", hex: "#e2bd9b" } }),
      v("FB-PF-290", 13500, 0, { color: { name: "290", hex: "#c08a63" } }),
      v("FB-PF-420", 13500, 0, { color: { name: "420", hex: "#7d5039" } }),
    ],
  },
  {
    slug: "huda-beauty-easy-bake-loose-powder",
    title: "Easy Bake Loose Baking & Setting Powder",
    brand: "huda-beauty",
    category: "makeup/face",
    short: "A silky, finely-milled powder to bake, set and blur.",
    variants: [
      v("HB-EB-PC", 12500, 9, { color: { name: "Pound Cake", hex: "#e7d2bb" } }),
      v("HB-EB-CC", 12500, 7, { color: { name: "Cherry Blossom", hex: "#efd8d4" } }),
      v("HB-EB-BC", 12500, 4, { color: { name: "Banana Bread", hex: "#d9b98c" } }),
    ],
  },
  {
    slug: "huda-beauty-legit-lashes-mascara",
    title: "Legit Lashes Double-Ended Mascara",
    brand: "huda-beauty",
    category: "makeup/eyes",
    short: "Two formulas in one for lengthened, volumised lashes.",
    variants: [v("HB-LL-BLK", 8900, 13, { color: { name: "Very Black", hex: "#141414" } })],
  },
  {
    slug: "rare-beauty-perfect-strokes-mascara",
    title: "Perfect Strokes Universal Volumizing Mascara",
    brand: "rare-beauty",
    category: "makeup/eyes",
    short: "A lightweight mascara that lifts, curls and adds volume.",
    flags: { newArrival: true },
    variants: [v("RB-PSM-BLK", 7900, 10, { color: { name: "Black", hex: "#111111" } })],
  },
  {
    slug: "charlotte-tilbury-powder-sculpt-brush",
    title: "Powder & Sculpt Brush",
    brand: "charlotte-tilbury",
    category: "makeup/brushes",
    short: "A tapered brush for sculpting and setting with powder.",
    variants: [v("CT-BR-PS", 14500, 5)],
  },

  // ── Fragrance ──
  {
    slug: "sol-de-janeiro-cheirosa-62-perfume-mist",
    title: "Cheirosa 62 Perfume Mist",
    brand: "sol-de-janeiro",
    category: "fragrance/women",
    short: "Pistachio, salted caramel and vanilla — the signature Bum Bum scent.",
    flags: { bestSeller: true },
    variants: [v("SDJ-C62-240", 11900, 14, { size: "240 ml" }), v("SDJ-C62-90", 6900, 9, { size: "90 ml" })],
  },
  {
    slug: "fenty-beauty-fenty-eau-de-parfum",
    title: "Fenty Eau de Parfum",
    brand: "fenty-beauty",
    category: "fragrance/unisex",
    short: "Warm, skin-close notes of magnolia, musk and amber.",
    flags: { newArrival: true, featured: true },
    variants: [v("FB-EDP-75", 39500, 4, { size: "75 ml" }), v("FB-EDP-10", 9500, 10, { size: "10 ml" })],
  },
  {
    slug: "sol-de-janeiro-cheirosa-71-perfume-mist",
    title: "Cheirosa 71 Perfume Mist",
    brand: "sol-de-janeiro",
    category: "fragrance/unisex",
    short: "Juicy dragon fruit, pink peppercorn and vanilla orchid.",
    variants: [v("SDJ-C71-90", 6900, 11, { size: "90 ml" })],
  },
  {
    slug: "sol-de-janeiro-cheirosa-40-mini",
    title: "Cheirosa 40 Perfume Mist — Travel",
    brand: "sol-de-janeiro",
    category: "fragrance/minis",
    short: "Pink dragon fruit and cocoa — in a handbag-sized mist.",
    tags: ["gift"],
    variants: [v("SDJ-C40-30", 3500, 30, { size: "30 ml" })],
  },
  {
    slug: "charlotte-tilbury-scent-of-a-dream",
    title: "Scent of a Dream Eau de Parfum",
    brand: "charlotte-tilbury",
    category: "fragrance/women",
    short: "A floral-chypre with pheromone-infused accords.",
    availability: "preorder",
    variants: [v("CT-SOAD-50", 34900, 0, { size: "50 ml" })],
  },

  // ── Hair ──
  {
    slug: "drunk-elephant-bamboo-booster",
    title: "Bamboo Booster Hair Serum",
    brand: "drunk-elephant",
    category: "hair/treatments",
    short: "A lightweight scalp serum for fuller, healthier-looking hair.",
    variants: [v("DE-BB-50", 14900, 6, { size: "50 ml" })],
  },
  {
    slug: "drunk-elephant-cocomino-glossing-shampoo",
    title: "Cocomino Glossing Shampoo",
    brand: "drunk-elephant",
    category: "hair/shampoo-conditioner",
    short: "A gentle, glossing shampoo for all hair types.",
    variants: [v("DE-CGS-240", 9900, 8, { size: "240 ml" })],
  },

  // ── Bath & Body ──
  {
    slug: "sol-de-janeiro-brazilian-bum-bum-cream",
    title: "Brazilian Bum Bum Cream",
    brand: "sol-de-janeiro",
    category: "body/moisturisers",
    short: "A fast-absorbing body cream with cupuaçu butter and the Cheirosa 62 scent.",
    flags: { bestSeller: true, featured: true },
    variants: [
      v("SDJ-BBB-240", 14900, 12, { size: "240 ml", compareAt: 16900 }),
      v("SDJ-BBB-75", 6500, 18, { size: "75 ml" }),
    ],
  },
  {
    slug: "rare-beauty-find-comfort-body-lotion",
    title: "Find Comfort Hydrating Body Lotion",
    brand: "rare-beauty",
    category: "body/moisturisers",
    short: "A calming body lotion with a soft, comforting scent.",
    variants: [v("RB-FCL-250", 10500, 7, { size: "250 ml" })],
  },
];

/**
 * Starting delivery rates (rupees): one flat fee per district, whatever the weight (client's decision).
 * Change a district afterwards with `npm run settings -- rate:Kandy=550`.
 */
export const DELIVERY_RATES = {
  colombo: { base: 350, eta: "1–2 working days" },
  suburbs: { base: 400, eta: "2–3 working days" },
  outstation: { base: 500, eta: "2–4 working days" },
  perExtraKg: 0,
  expressColombo: { surcharge: 300, eta: "Next working day" },
};

export const DISTRICT_PROVINCE: Record<string, string> = {
  Colombo: "Western",
  Gampaha: "Western",
  Kalutara: "Western",
  Kandy: "Central",
  Matale: "Central",
  "Nuwara Eliya": "Central",
  Galle: "Southern",
  Matara: "Southern",
  Hambantota: "Southern",
  Jaffna: "Northern",
  Kilinochchi: "Northern",
  Mannar: "Northern",
  Vavuniya: "Northern",
  Mullaitivu: "Northern",
  Batticaloa: "Eastern",
  Ampara: "Eastern",
  Trincomalee: "Eastern",
  Kurunegala: "North Western",
  Puttalam: "North Western",
  Anuradhapura: "North Central",
  Polonnaruwa: "North Central",
  Badulla: "Uva",
  Monaragala: "Uva",
  Ratnapura: "Sabaragamuwa",
  Kegalle: "Sabaragamuwa",
};

export const PAGES = [
  { slug: "about", title: "About us" },
  { slug: "contact", title: "Contact us" },
  { slug: "delivery", title: "Delivery information" },
  { slug: "returns", title: "Returns & exchanges" },
  { slug: "authenticity", title: "Our authenticity promise" },
  { slug: "pre-orders", title: "How pre-orders work" },
  { slug: "payment-options", title: "Payment options" },
  { slug: "faq", title: "Frequently asked questions" },
  { slug: "privacy", title: "Privacy policy" },
  { slug: "terms", title: "Terms & conditions" },
  { slug: "cookies", title: "Cookie policy" },
];

/**
 * DEMO product copy by top-level category — gives the product page's tabs
 * (Details, How to use, Ingredients, Key benefits) realistic placeholder text.
 * Replace with the brands' real copy in Admin → Products (Phase 7).
 */
export const DEMO_COPY: Record<
  string,
  { description: (title: string, brand: string) => string; howToUse: string; ingredients: string; benefits: string[] }
> = {
  skincare: {
    description: (t, b) =>
      `${t} by ${b} is a considered step for a calm, comfortable complexion.\n\nThe texture sinks in quickly without stickiness, layers well under sunscreen and makeup, and suits Sri Lanka's warm, humid climate.`,
    howToUse:
      "Use morning and/or evening on clean skin. Smooth a small amount over the face and neck, avoiding the eye area. Follow with moisturiser, and SPF in the morning.",
    ingredients:
      "Aqua/Water, Glycerin, Butylene Glycol, Niacinamide, Sodium Hyaluronate, Panthenol, Allantoin, Ceramide NP, Tocopherol, Carbomer, Tromethamine, Ethylhexylglycerin, Phenoxyethanol. (Demo list — see packaging for the exact formula.)",
    benefits: ["Hydrates and comforts", "Supports the skin barrier", "Lightweight, non-greasy finish"],
  },
  makeup: {
    description: (t, b) =>
      `${t} from ${b} delivers buildable colour with a comfortable, long-wearing feel.\n\nBlend for a soft wash or layer for impact — the formula stays put through Colombo heat without settling.`,
    howToUse:
      "Apply a small amount with fingertips, a brush or a sponge. Blend outwards and build in thin layers to your preferred intensity.",
    ingredients:
      "Dimethicone, Isododecane, Trimethylsiloxysilicate, Mica, Silica, Tocopheryl Acetate, Phenoxyethanol. May contain: CI 77891, CI 77491, CI 77492, CI 77499, CI 15850. (Demo list — see packaging.)",
    benefits: [
      "Buildable, blendable colour",
      "Long-wearing, comfortable feel",
      "Flattering on a wide range of skin tones",
    ],
  },
  fragrance: {
    description: (t, b) =>
      `${t} by ${b} is a signature scent with a luminous opening and a warm, lingering dry-down.\n\nWear it close to the skin for an intimate trail or layer with the matching body products for longevity.`,
    howToUse: "Spray onto pulse points — wrists, neck and behind the ears — from about 15 cm away. Do not rub.",
    ingredients:
      "Alcohol Denat., Parfum/Fragrance, Aqua/Water, Limonene, Linalool, Coumarin, Benzyl Salicylate. (Demo list — see packaging.)",
    benefits: ["Long-lasting scent", "Layerable with body care", "Elegant gift-ready presentation"],
  },
  hair: {
    description: (t, b) =>
      `${t} by ${b} restores softness and shine while respecting the scalp.\n\nFormulated to tame humidity frizz and leave hair light, glossy and easy to style.`,
    howToUse: "Apply to damp hair, concentrating on mid-lengths and ends. Leave on or rinse as directed on the pack.",
    ingredients:
      "Aqua/Water, Cetearyl Alcohol, Behentrimonium Chloride, Glycerin, Argania Spinosa Kernel Oil, Hydrolyzed Keratin, Parfum, Phenoxyethanol. (Demo list — see packaging.)",
    benefits: ["Smooths frizz in humidity", "Adds shine and softness", "Suitable for colour-treated hair"],
  },
  body: {
    description: (t, b) =>
      `${t} by ${b} turns everyday body care into a small ritual.\n\nA rich yet fast-absorbing texture leaves skin soft, comforted and delicately scented.`,
    howToUse: "Massage generously into clean, dry skin, paying attention to dry areas such as elbows and knees.",
    ingredients:
      "Aqua/Water, Glycerin, Butyrospermum Parkii (Shea) Butter, Caprylic/Capric Triglyceride, Cocos Nucifera Oil, Parfum, Tocopherol, Phenoxyethanol. (Demo list — see packaging.)",
    benefits: ["Deeply moisturising", "Fast-absorbing", "Delicately scented"],
  },
};
