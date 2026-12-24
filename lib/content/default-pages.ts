/**
 * Starting copy for the information pages. Shown until a page is published in
 * Admin → Content → Pages; opening a page there loads this copy to edit.
 * ONE PLUSH should read and adjust every page (especially Privacy, Terms and Returns)
 * before launch: it is a sensible starting point, not legal advice.
 */
import { getSiteSettings } from "@/lib/config/site";

export type DefaultPage = {
  slug: string;
  title: string;
  description: string;
  body: string;
  faqs?: { q: string; a: string }[];
};

const s = getSiteSettings();
const wa = `https://wa.me/${s.phone.whatsapp}`;
const contactLine = `<a href="tel:${s.phone.e164}">${s.phone.display}</a>, <a href="${wa}">WhatsApp</a> or <a href="mailto:${s.email}">${s.email}</a>`;

export const DEFAULT_PAGES: DefaultPage[] = [
  {
    slug: "about",
    title: "About us",
    description: "Authentic imported beauty, chosen by hand and delivered across Sri Lanka.",
    body: `<p><strong>${s.heritage.long}.</strong></p>
<p>We began with a simple wish: that the skincare, makeup and fragrance loved around the world should be easy to find in Sri Lanka, genuine, fairly priced and cared for from the moment it leaves the brand to the moment it reaches you.</p>
<h2>What we promise</h2>
<ul><li><strong>Only the real thing.</strong> Every product is imported from the brand or its authorised distributors. We never sell grey-market or refilled stock.</li>
<li><strong>Stored with care.</strong> Kept away from heat and light, and checked again before it is packed.</li>
<li><strong>Advice from people who use it.</strong> Ask us anything on WhatsApp: shades, routines, what suits your skin in our climate.</li></ul>
<h2>Sri Lanka – Nature’s Finest Masterpiece!</h2>
<p>Our island inspires everything we do, from the gentle way we wrap each order to the care we take choosing what earns a place on our shelves.</p>`,
  },
  {
    slug: "contact",
    title: "Contact us",
    description: "Call, WhatsApp or email ONE PLUSH. We’re happy to help.",
    body: `<p>Questions about an order, a shade or a pre-order? Our team replies ${s.location.hours}.</p>`,
  },
  {
    slug: "faq",
    title: "Frequently asked questions",
    description: "Delivery, pre-orders, payments, returns and authenticity at ONE PLUSH.",
    body: "<p>Can’t find your answer? Message us on WhatsApp and we’ll help.</p>",
    faqs: [
      {
        q: "Are your products authentic?",
        a: "Yes. Everything we sell is imported from the brand or its authorised distributors. We never sell copies, testers or refilled products.",
      },
      {
        q: "How long does delivery take?",
        a: `In-stock items are dispatched within ${s.readyToDispatchDays} and delivered by Pronto Lanka island-wide. Delivery fees depend on your district and are shown at checkout.`,
      },
      {
        q: "Do you offer free delivery?",
        a: `Yes, orders over Rs. ${s.freeDeliveryThreshold.toLocaleString("en-LK")} are delivered free.`,
      },
      {
        q: "How do pre-orders work?",
        a: `Pre-order items are imported for you and usually arrive in about ${s.preOrderEtaWorkingDays} working days. You pay when you order and we keep you updated by email.`,
      },
      {
        q: "How can I pay?",
        a: "By Visa, Mastercard, American Express, eZ Cash, Genie and more through PayHere’s secure payment page. We never see or store your card details.",
      },
      {
        q: "Can I return a product?",
        a: "Unopened products in their original packaging can be returned within 7 days of delivery. See our Returns page for details.",
      },
      {
        q: "How do I track my order?",
        a: "Use the link in your order email, or enter your order number and email on the Track your order page.",
      },
      {
        q: "Can you gift-wrap my order?",
        a: "When gift wrapping is offered, you can choose it at checkout and add a personal note.",
      },
    ],
  },
  {
    slug: "delivery",
    title: "Delivery information",
    description: "Island-wide delivery with Pronto Lanka. Fees by district, free over a set amount.",
    body: `<h2>Who delivers</h2><p>Every order is delivered by <strong>Pronto Lanka</strong>, island-wide.</p>
<h2>How long it takes</h2><ul><li><strong>Ready to dispatch:</strong> packed and handed to the courier within ${s.readyToDispatchDays}, then usually delivered within 1–3 working days depending on your area.</li>
<li><strong>Pre-order:</strong> about ${s.preOrderEtaWorkingDays} working days, as the item is imported for you.</li></ul>
<p>If your order has both, we send it once everything is here, unless you ask us to split it.</p>
<h2>What it costs</h2><p>A flat fee for your district, shown at checkout before you pay. Orders over <strong>Rs. ${s.freeDeliveryThreshold.toLocaleString("en-LK")}</strong> are delivered free.</p>
<h2>Tracking</h2><p>When your parcel leaves us we email you the courier’s waybill number and a tracking link.</p>
<h2>Questions</h2><p>Call ${contactLine}.</p>`,
  },
  {
    slug: "pre-orders",
    title: "How pre-orders work",
    description: "Reserve the newest launches. Imported to order, delivered in about 12 working days.",
    body: `<ol><li><strong>Choose and pay.</strong> Pre-order items are marked clearly on the product page and in your bag.</li>
<li><strong>We import it for you</strong> directly from the brand or its authorised distributor.</li>
<li><strong>We keep you posted</strong> by email as your order moves.</li>
<li><strong>Delivered</strong> in about <strong>${s.preOrderEtaWorkingDays} working days</strong> from your order.</li></ol>
<p>If a brand delays a launch we tell you straight away, and you can choose to wait or receive a full refund.</p>`,
  },
  {
    slug: "returns",
    title: "Returns & exchanges",
    description: "Return unopened products within 7 days. Damaged or wrong items replaced.",
    body: `<h2>Changed your mind?</h2><p>For hygiene reasons we can accept returns of <strong>unopened, unused products in their original sealed packaging</strong> within <strong>7 days</strong> of delivery.</p>
<h2>Something wrong?</h2><p>If an item arrives damaged, faulty or isn’t what you ordered, contact us within 48 hours with a photo and we’ll replace it or refund you, including delivery.</p>
<h2>How to return</h2><ol><li>Contact us on ${contactLine} with your order number.</li><li>We’ll arrange the collection or tell you where to send it.</li><li>Once it’s checked, we refund to your original payment method within 7–10 working days.</li></ol>
<p>Pre-order items can be cancelled before they are shipped to us; after that the usual return rules apply.</p>`,
  },
  {
    slug: "payment-options",
    title: "Payment options",
    description: "Pay securely by card, eZ Cash, Genie and more through PayHere.",
    body: `<h2>Card and mobile wallets</h2><p>Visa, Mastercard, American Express, eZ Cash, Genie and other options on <strong>PayHere</strong>’s secure payment page. Your card details go straight to PayHere: ONE PLUSH never sees or stores them.</p>
<h2>Cash on delivery and bank transfer</h2><p>When these are offered they appear at checkout, with any limits or fees shown before you place your order.</p>
<h2>Prices</h2><p>All prices are in Sri Lankan rupees and include any taxes that apply.</p>`,
  },
  {
    slug: "authenticity",
    title: "Our authenticity promise",
    description: "100% genuine products, imported from the brands and their authorised distributors.",
    body: `<p>Every product on ONE PLUSH is <strong>100% authentic</strong>. We buy only from the brands themselves or their authorised distributors, keep the paperwork for every shipment, and never sell grey-market, tester or refilled stock.</p>
<h2>Cared for on the way</h2><p>Beauty is sensitive to heat and light, so we store and pack every item carefully and check expiry dates before dispatch.</p>
<h2>If you’re ever unsure</h2><p>Contact us on ${contactLine} and we’ll show you exactly where it came from.</p>`,
  },
  {
    slug: "privacy",
    title: "Privacy policy",
    description: "How ONE PLUSH collects, uses and protects your personal data.",
    body: `<p>This policy explains how ONE PLUSH (“we”) handles your personal data, in line with Sri Lanka’s <strong>Personal Data Protection Act, No. 9 of 2022</strong>.</p>
<h2>What we collect</h2><ul><li>Your name, email, phone and delivery address, to take and deliver your orders.</li><li>Your order history and wishlist, if you have an account.</li><li>Basic technical data (such as your IP address) to keep the site secure and stop fraud.</li><li>Analytics and marketing cookies only if you agree to them.</li></ul>
<h2>What we never collect</h2><p>Card details. Payments are made on PayHere’s secure page and your card details go straight to PayHere.</p>
<h2>Who we share it with</h2><p>Only what is needed: PayHere (payments), Pronto Lanka (delivery), our email provider (order emails) and our hosting providers. We never sell your data.</p>
<h2>How long we keep it</h2><p>Order records are kept as long as the law requires for accounting. Other data is deleted when no longer needed, or when you ask.</p>
<h2>Your rights</h2><p>You can ask to see, correct or delete your data, or withdraw consent to marketing at any time. Email <a href="mailto:${s.email}">${s.email}</a>, or use the settings in your account.</p>
<h2>Security</h2><p>Passwords are stored securely hashed, sign-ins are confirmed by an emailed code, and all traffic is encrypted.</p>`,
  },
  {
    slug: "terms",
    title: "Terms & conditions",
    description: "The terms for shopping at oneplush.lk.",
    body: `<p>By using oneplush.lk and placing an order you agree to these terms.</p>
<h2>Orders</h2><p>Your order is accepted when we confirm it by email. If an item becomes unavailable or a price was shown in error, we will contact you and you can choose to cancel for a full refund.</p>
<h2>Prices and payment</h2><p>Prices are in Sri Lankan rupees. Unpaid card orders are held for a short time and then released.</p>
<h2>Delivery</h2><p>Delivery times are estimates; see Delivery information. Risk passes to you on delivery.</p>
<h2>Pre-orders</h2><p>Pre-order dates depend on the brand. If a launch is delayed you may cancel for a full refund.</p>
<h2>Returns</h2><p>See Returns & exchanges. Your statutory rights are not affected.</p>
<h2>Accounts</h2><p>Keep your password private. We may suspend accounts used for fraud or abuse.</p>
<h2>Law</h2><p>These terms are governed by the laws of Sri Lanka.</p>`,
  },
  {
    slug: "cookies",
    title: "Cookie policy",
    description: "Which cookies oneplush.lk uses and how to choose.",
    body: `<h2>Essential cookies (always on)</h2><p>Keep you signed in, remember your bag and protect forms from abuse. The site can’t work without them.</p>
<h2>Analytics cookies (only with your consent)</h2><p>Help us understand which pages are useful, through Google Analytics.</p>
<h2>Marketing cookies (only with your consent)</h2><p>Let us measure our adverts, through the Meta pixel.</p>
<h2>Your choice</h2><p>You choose when you first visit, and can change your mind any time with the “Cookie settings” link at the bottom of every page.</p>`,
  },
];

export const defaultPage = (slug: string) => DEFAULT_PAGES.find((p) => p.slug === slug) ?? null;
