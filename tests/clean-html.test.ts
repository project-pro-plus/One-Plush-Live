import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { cleanHtml, richOrPlain } = await import("@/lib/admin/html");

describe("cleanHtml", () => {
  it("keeps the editor's formatting", () => {
    const html =
      "<h2>Why</h2><p><strong>Soft</strong> and <em>light</em></p><ul><li>one</li></ul><blockquote>q</blockquote>";
    expect(cleanHtml(html)).toBe(html);
  });

  it("removes scripts, styles and event handlers", () => {
    expect(cleanHtml('<p onclick="x()">Hi<script>alert(1)</script><style>p{}</style></p>')).toBe("<p>Hi</p>");
    expect(
      cleanHtml('<img src=x onerror="alert(1)"><svg><script>alert(1)</script></svg><iframe src="//e.com"></iframe>'),
    ).toBe("");
  });

  it("only allows safe links", () => {
    expect(cleanHtml('<a href="javascript:alert(1)">x</a>')).toBe("<a>x</a>");
    expect(cleanHtml('<a href="JaVaScRiPt:alert(1)">x</a>')).toBe("<a>x</a>");
    expect(cleanHtml('<a href="data:text/html,hi">x</a>')).toBe("<a>x</a>");
    expect(cleanHtml('<a href="//evil.com">x</a>')).toBe("<a>x</a>");
    expect(cleanHtml('<a href="/c/skincare" target="_top">x</a>')).toBe('<a href="/c/skincare">x</a>');
    expect(cleanHtml('<a href="mailto:hello@oneplush.lk">x</a>')).toBe('<a href="mailto:hello@oneplush.lk">x</a>');
  });

  it("opens other sites in a new tab, safely", () => {
    expect(cleanHtml('<a href="https://brand.com" rel="opener">x</a>')).toBe(
      '<a href="https://brand.com" target="_blank" rel="noopener noreferrer nofollow">x</a>',
    );
  });

  it("drops empty paragraphs and leaves plain text alone", () => {
    expect(cleanHtml("<p></p><p>a</p>")).toBe("<p>a</p>");
    expect(richOrPlain("Plain & simple")).toBe("Plain & simple");
  });
});
