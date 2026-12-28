import { describe, expect, it } from "vitest";
import { navigationInput } from "@/lib/content/schemas";
import { arrangeMenu, mainNav } from "@/lib/nav";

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
