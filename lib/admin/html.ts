import "server-only";
import sanitizeHtml from "sanitize-html";

const TAGS = [
  "p",
  "br",
  "h2",
  "h3",
  "h4",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "a",
  "ul",
  "ol",
  "li",
  "blockquote",
  "hr",
];

/**
 * Rich text from the admin editor, cleaned on the server before it is saved, so no
 * script, style or event handler can ever reach the storefront (no stored XSS).
 */
export function cleanHtml(html: string | null | undefined): string {
  if (!html) return "";
  const clean = sanitizeHtml(html, {
    allowedTags: TAGS,
    allowedAttributes: { a: ["href", "target", "rel"] },
    // Only web, email and phone links, or links within this site ("/…", "#…").
    allowedSchemes: ["http", "https", "mailto", "tel"],
    allowedSchemesAppliedToAttributes: ["href"],
    allowProtocolRelative: false,
    // Script, style and similar blocks are dropped with everything inside them.
    nonTextTags: ["script", "style", "textarea", "option", "noscript", "iframe", "object", "embed", "svg", "math"],
    transformTags: {
      // Links to other sites open safely in a new tab; links within the site keep only href.
      a: (tagName, attribs): sanitizeHtml.Tag => {
        const href = attribs.href ?? "";
        if (/^https?:/i.test(href)) {
          return { tagName, attribs: { href, target: "_blank", rel: "noopener noreferrer nofollow" } };
        }
        return { tagName, attribs: href ? { href } : {} };
      },
    },
  });
  return clean.replace(/<p><\/p>/g, "").trim();
}

/** Plain text (for descriptions, search and meta tags). */
export function textOf(html: string | null | undefined): string {
  return (html ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/** Older plain text stays as it is; HTML from the editor is cleaned. */
export const richOrPlain = (v: string | null | undefined) =>
  v?.trimStart().startsWith("<") ? cleanHtml(v) : (v ?? "");
