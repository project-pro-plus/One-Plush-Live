/**
 * Main navigation + mega-menu content. Links, columns and promo cards are changed here;
 * Admin → Content → Menus only changes the labels and order of the main menu and footer.
 * Each main item, and each link within a footer column, needs its own `href`: saved labels and order are matched by it.
 */
import { brands } from "@/lib/demo/catalog";
import type { MediaAsset } from "@/lib/media/url";

export type NavLink = { label: string; href: string };
export type NavColumn = { title: string; links: NavLink[] };
/** `key` never changes: the admin's saved titles and order are matched by it. */
export type FooterColumn = NavColumn & { key: string };
export type NavItem = {
  label: string;
  href: string;
  /** Mega-menu columns. Items without columns are plain links. */
  columns?: NavColumn[];
  /** Promo card shown on the right of the mega menu. */
  promo?: { eyebrow: string; title: string; href: string; cta: string; image?: MediaAsset | null };
  highlight?: boolean;
};

const azBrands = [...brands].sort((a, b) => a.name.localeCompare(b.name, "en"));

const featuredBrands: NavColumn = {
  title: "Featured brands",
  links: brands.slice(0, 6).map((b) => ({ label: b.name, href: `/brands/${b.slug}` })),
};

export const mainNav: NavItem[] = [
  { label: "Shop", href: "/shop" },
  {
    label: "Brands",
    href: "/brands",
    columns: [
      {
        title: "Brands A–Z",
        links: azBrands.slice(0, 8).map((b) => ({ label: b.name, href: `/brands/${b.slug}` })),
      },
      {
        title: "\u00a0",
        links: azBrands.slice(8).map((b) => ({ label: b.name, href: `/brands/${b.slug}` })),
      },
      {
        title: "Discover",
        links: [
          { label: "All brands", href: "/brands" },
          { label: "K-Beauty", href: "/search?q=k-beauty" },
          { label: "Fragrance-free skincare", href: "/c/skincare?preference=fragrance-free" },
          { label: "New in", href: "/new-in" },
        ],
      },
    ],
    promo: {
      eyebrow: "Beauty houses",
      title: "One address for the world’s most-loved beauty",
      href: "/brands",
      cta: "Explore brands",
    },
  },
  {
    label: "Skincare",
    href: "/c/skincare",
    columns: [
      {
        title: "Shop by category",
        links: [
          { label: "Cleansers", href: "/c/skincare/cleansers" },
          { label: "Toners", href: "/c/skincare/toners" },
          { label: "Serums", href: "/c/skincare/serums" },
          { label: "Moisturisers", href: "/c/skincare/moisturisers" },
          { label: "Masks", href: "/c/skincare/masks" },
          { label: "Eye care", href: "/c/skincare/eye-care" },
          { label: "Sun care", href: "/c/skincare/sun-care" },
        ],
      },
      {
        title: "Shop by concern",
        links: [
          { label: "Hydration", href: "/c/skincare?concern=dryness" },
          { label: "Blemishes", href: "/c/skincare?concern=blemishes" },
          { label: "Dark spots", href: "/c/skincare?concern=dark-spots" },
          { label: "Fine lines", href: "/c/skincare?concern=fine-lines" },
          { label: "Sensitive skin", href: "/c/skincare?skin-type=sensitive" },
        ],
      },
      featuredBrands,
    ],
    promo: {
      eyebrow: "The Ritual Edit",
      title: "Slow mornings, soft skin",
      href: "/journal/the-ritual-edit",
      cta: "Read the edit",
    },
  },
  {
    label: "Makeup",
    href: "/c/makeup",
    columns: [
      {
        title: "Shop by category",
        links: [
          { label: "Face", href: "/c/makeup/face" },
          { label: "Eyes", href: "/c/makeup/eyes" },
          { label: "Lips", href: "/c/makeup/lips" },
          { label: "Cheeks", href: "/c/makeup/cheeks" },
          { label: "Brushes", href: "/c/makeup/brushes" },
        ],
      },
      {
        title: "Edits",
        links: [
          { label: "Matte finish", href: "/c/makeup?finish=matte" },
          { label: "Dewy finish", href: "/c/makeup?finish=dewy" },
        ],
      },
      featuredBrands,
    ],
    promo: { eyebrow: "Just landed", title: "The new blush wardrobe", href: "/new-in", cta: "Shop new in" },
  },
  {
    label: "Fragrance",
    href: "/c/fragrance",
    columns: [
      {
        title: "Shop by category",
        links: [
          { label: "Women", href: "/c/fragrance/women" },
          { label: "Men", href: "/c/fragrance/men" },
          { label: "Unisex", href: "/c/fragrance/unisex" },
          { label: "Minis & travel", href: "/c/fragrance/minis" },
        ],
      },
      featuredBrands,
    ],
    promo: { eyebrow: "Gifting", title: "Scents to remember the season by", href: "/c/gifts-sets", cta: "Shop gifts" },
  },
  {
    label: "Hair",
    href: "/c/hair",
    columns: [
      {
        title: "Shop by category",
        links: [
          { label: "Shampoo & conditioner", href: "/c/hair/shampoo-conditioner" },
          { label: "Treatments", href: "/c/hair/treatments" },
          { label: "Styling", href: "/c/hair/styling" },
          { label: "Hair tools", href: "/c/hair/tools" },
        ],
      },
      featuredBrands,
    ],
  },
  {
    label: "Body",
    href: "/c/body",
    columns: [
      {
        title: "Shop by category",
        links: [
          { label: "Body wash", href: "/c/body/body-wash" },
          { label: "Lotions & creams", href: "/c/body/moisturisers" },
          { label: "Body mists", href: "/c/body/mists" },
          { label: "Hand care", href: "/c/body/hand-care" },
        ],
      },
      featuredBrands,
    ],
  },
  { label: "Tools", href: "/c/tools-accessories" },
  { label: "New In", href: "/new-in" },
  { label: "Best Sellers", href: "/best-sellers" },
  { label: "Offers", href: "/offers", highlight: true },
  { label: "Pre-Order", href: "/pre-order" },
];

/** Items from the code with the labels and order saved in the admin, matched by `href`. Unsaved ones go last. */
function arrange<T extends NavLink>(items: T[], saved: NavLink[]): T[] {
  const left = new Map(items.map((m) => [m.href, m]));
  const out: T[] = [];
  for (const { label, href } of saved) {
    const item = left.get(href);
    if (!item) continue;
    left.delete(href);
    out.push({ ...item, label });
  }
  return [...out, ...left.values()];
}

export const arrangeMenu = (saved: NavLink[]): NavItem[] => arrange(mainNav, saved);

/** The footer with the titles, labels and order saved in the admin. Columns are matched by `key`. */
export function arrangeFooter(saved: FooterColumn[]): FooterColumn[] {
  const left = new Map(footerNav.map((c) => [c.key, c]));
  const out: FooterColumn[] = [];
  for (const { key, title, links } of saved) {
    const col = left.get(key);
    if (!col) continue;
    left.delete(key);
    out.push({ key, title, links: arrange(col.links, links) });
  }
  return [...out, ...left.values()];
}

export const footerNav: FooterColumn[] = [
  {
    key: "shop",
    title: "Shop",
    links: [
      { label: "Shop all", href: "/shop" },
      { label: "Skincare", href: "/c/skincare" },
      { label: "Makeup", href: "/c/makeup" },
      { label: "Fragrance", href: "/c/fragrance" },
      { label: "Hair", href: "/c/hair" },
      { label: "Bath & Body", href: "/c/body" },
      { label: "Gifts & Sets", href: "/c/gifts-sets" },
      { label: "Offers", href: "/offers" },
    ],
  },
  {
    key: "help",
    title: "Help",
    links: [
      { label: "Track your order", href: "/track" },
      { label: "Delivery information", href: "/delivery" },
      { label: "How pre-orders work", href: "/pre-orders" },
      { label: "Returns & exchanges", href: "/returns" },
      { label: "Payment options", href: "/payment-options" },
      { label: "FAQ", href: "/faq" },
    ],
  },
  {
    key: "about",
    title: "About",
    links: [
      { label: "About us", href: "/about" },
      { label: "Authenticity promise", href: "/authenticity" },
      { label: "Brands A–Z", href: "/brands" },
      { label: "The Ritual Edit", href: "/journal" },
      { label: "Contact", href: "/contact" },
      { label: "Privacy policy", href: "/privacy" },
      { label: "Terms & conditions", href: "/terms" },
      { label: "Cookie policy", href: "/cookies" },
    ],
  },
];
