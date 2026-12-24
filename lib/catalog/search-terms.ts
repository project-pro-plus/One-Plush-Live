/** Turning what shoppers type into search terms (pure — unit-tested in tests/catalog.test.ts). */

const STOP_WORDS = new Set(["a", "an", "and", "for", "in", "of", "on", "or", "the", "to", "with"]);

/** Everyday words → how the catalogue says it (matched as phrases in tags, categories and titles). */
const SYNONYMS: Record<string, string[]> = {
  sunscreen: ["spf", "sun care"],
  sunblock: ["spf", "sun care"],
  perfume: ["fragrance"],
  cologne: ["fragrance"],
  scent: ["fragrance"],
  korean: ["k-beauty"],
  kbeauty: ["k-beauty"],
};

export type SearchTerm = {
  word: string;
  /** Allowed typos: short words must match exactly, long ones may have two. */
  maxEdits: 0 | 1 | 2;
  synonyms: string[];
};

/** Up to six meaningful words. Every one of them has to match (see search.ts). */
export function searchTerms(q: string): SearchTerm[] {
  const words = q.toLowerCase().split(" ").filter(Boolean);
  const useful = words.filter((w) => !STOP_WORDS.has(w));
  return (useful.length ? useful : words).slice(0, 6).map((word) => ({
    word,
    maxEdits: word.length < 4 ? 0 : word.length < 8 ? 1 : 2,
    synonyms: Object.hasOwn(SYNONYMS, word) ? SYNONYMS[word] : [],
  }));
}

function editDistance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

/** Does a brand/category name match what was typed so far, allowing one typo? */
export function nearlyStarts(name: string, q: string): boolean {
  const n = name.toLowerCase();
  const s = q.toLowerCase();
  if (n.startsWith(s) || n.includes(` ${s}`)) return true;
  if (s.length < 4) return false;
  if (n.includes(s)) return true;
  // Compare with the start of the name, and of each word in it.
  const starts = [n, ...n.split(/[\s&+.-]+/)];
  return starts.some((w) =>
    [s.length - 1, s.length, s.length + 1].some((len) => len <= w.length && editDistance(w.slice(0, len), s) <= 1),
  );
}
