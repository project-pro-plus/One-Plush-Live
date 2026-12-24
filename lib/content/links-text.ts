/**
 * Menus are edited as plain text, one link per line:
 *
 *   ## Shop by category
 *   Cleansers | /c/skincare/cleansers
 *   Toners | /c/skincare/toners
 */
export type LinkColumn = { title: string; links: { label: string; href: string }[] };

export function columnsToText(cols: LinkColumn[]): string {
  return cols.map((c) => [`## ${c.title}`, ...c.links.map((l) => `${l.label} | ${l.href}`)].join("\n")).join("\n\n");
}

export function textToColumns(text: string): LinkColumn[] {
  const cols: LinkColumn[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("##")) {
      cols.push({ title: line.replace(/^#+\s*/, ""), links: [] });
      continue;
    }
    if (!cols.length) cols.push({ title: "", links: [] });
    const [label, ...rest] = line.split("|");
    cols.at(-1)!.links.push({ label: label.trim(), href: rest.join("|").trim() });
  }
  return cols;
}
