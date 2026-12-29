import { describe, expect, it } from "vitest";
import { heroButtons } from "@/lib/content/hero";
import { bannerInput, heroInput } from "@/lib/content/schemas";

const b = (label: string) => ({ label, href: `/${label}` });

describe("home hero", () => {
  it("keeps one button from each old slide", () => {
    expect(heroButtons([{ ctas: [b("a"), b("x")] }, { ctas: [b("b")] }, { ctas: [] }, { ctas: [b("c")] }])).toEqual([
      b("a"),
      b("b"),
      b("c"),
    ]);
  });
  it("shows the buttons of the single hero, three at most", () => {
    expect(heroButtons([{ ctas: [b("a"), b("b"), b("c"), b("d")] }])).toHaveLength(3);
    expect(heroButtons([])).toEqual([]);
  });
  it("needs a text and one to three complete buttons", () => {
    const ok = (ctas: unknown[], title = "Hello") => heroInput.safeParse({ title, ctas }).success;
    expect(ok([b("a"), b("b"), b("c")])).toBe(true);
    expect(ok([])).toBe(false);
    expect(ok([b("a"), b("b"), b("c"), b("d")])).toBe(false);
    expect(ok([{ label: "a", href: "" }])).toBe(false);
    expect(ok([b("a")], "")).toBe(false);
  });
  it("is no longer a kind of banner", () => {
    expect(bannerInput.safeParse({ placement: "hero", name: "x" }).success).toBe(false);
  });
});
