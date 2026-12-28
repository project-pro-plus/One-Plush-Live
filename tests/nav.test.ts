import { describe, expect, it } from "vitest";
import { navigationInput } from "@/lib/content/schemas";
import { arrangeFooter, arrangeMenu, footerNav, mainNav } from "@/lib/nav";

describe("main menu", () => {
  it("gives every item its own link, as saved labels are matched by it", () => {
    expect(new Set(mainNav.map((m) => m.href)).size).toBe(mainNav.length);
  });

  it("applies saved labels and order, and keeps the rest from the code", () => {
    const nav = arrangeMenu([
      { label: "Sale", href: "/offers" },
      { label: "Skin", href: "/c/skincare" },
      { label: "Again", href: "/offers" },
      { label: "Gone", href: "/not-in-code" },
    ]);
    const skincare = mainNav.find((m) => m.href === "/c/skincare")!;
    expect(nav[0]).toMatchObject({ label: "Sale", href: "/offers", highlight: true });
    expect(nav[1]).toEqual({ ...skincare, label: "Skin" });
    expect(nav).toHaveLength(mainNav.length);
    expect(arrangeMenu([])).toEqual(mainNav);
  });

  it("refuses extra fields and repeated labels", () => {
    const input = (main: unknown[]) => navigationInput.safeParse({ main, footer: [], announcements: [] }).success;
    expect(input([{ label: "Skin", href: "/c/skincare" }])).toBe(true);
    expect(input([{ label: "Skin", href: "/c/skincare", columns: [] }])).toBe(false);
    expect(
      input([
        { label: "Skin", href: "/c/skincare" },
        { label: "skin", href: "/c/body" },
      ]),
    ).toBe(false);
  });
});

describe("footer links", () => {
  it("has unique column keys, and unique links within a column", () => {
    expect(new Set(footerNav.map((c) => c.key)).size).toBe(footerNav.length);
    for (const c of footerNav) expect(new Set(c.links.map((l) => l.href)).size).toBe(c.links.length);
  });

  it("applies saved wording and order, and never takes links that are not in the code", () => {
    const footer = arrangeFooter([
      { key: "help", title: "Support", links: [{ label: "Questions", href: "/faq" }] },
      { key: "shop", title: "Shop", links: [{ label: "Bad", href: "https://example.com" }] },
      { key: "extra", title: "Extra", links: [] },
    ]);
    const code = (key: string) => footerNav.find((c) => c.key === key)!;
    expect(footer.map((c) => c.key)).toEqual(["help", "shop", "about"]);
    expect(footer[0].title).toBe("Support");
    expect(footer[0].links[0]).toEqual({ label: "Questions", href: "/faq" });
    expect(footer[0].links).toHaveLength(code("help").links.length);
    expect(footer[1].links).toEqual(code("shop").links);
    expect(arrangeFooter([])).toEqual(footerNav);
  });
});
