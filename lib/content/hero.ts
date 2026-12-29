/** The home hero (client-safe): one fixed text, one background and up to three buttons that take turns. */
export const HERO_BUTTONS = 3;

export type HeroButton = { label: string; href: string };

/**
 * The hero is the first "hero" banner. Older data has several slides with a button each:
 * their buttons are kept until the hero is saved once in the admin.
 */
export function heroButtons(slides: { ctas: HeroButton[] }[]): HeroButton[] {
  const all = slides.length > 1 ? slides.flatMap((s) => s.ctas.slice(0, 1)) : (slides[0]?.ctas ?? []);
  return all.filter((c) => c.label && c.href).slice(0, HERO_BUTTONS);
}
