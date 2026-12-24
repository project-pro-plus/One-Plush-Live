import "server-only";
import DOMPurify from "isomorphic-dompurify";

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
  const clean = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: TAGS,
    ALLOWED_ATTR: ["href"],
    ALLOWED_URI_REGEXP: /^(?:https?:|mailto:|tel:|\/(?!\/)|#)/i,
  });
  // Links to other sites open safely in a new tab.
  return clean
    .replace(/<a href="(https?:[^"]*)">/g, '<a href="$1" target="_blank" rel="noopener noreferrer nofollow">')
    .replace(/<p><\/p>/g, "")
    .trim();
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
