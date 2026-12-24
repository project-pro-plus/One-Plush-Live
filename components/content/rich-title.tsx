/** "Gifts they’ll *treasure*" → Gifts they’ll <em>treasure</em> (admin titles). */
export function RichTitle({ text }: { text: string }) {
  const parts = text.split(/\*([^*]+)\*/g);
  return <>{parts.map((p, i) => (i % 2 ? <em key={i}>{p}</em> : p))}</>;
}
