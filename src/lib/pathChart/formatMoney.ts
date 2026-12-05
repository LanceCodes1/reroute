// Whole dollars for the chart axis and the hidden table. Unknown is a word, never $0.
export function formatMoneyCents(cents: number | null): string {
  if (cents === null) return "Not enough info";
  return `$${Math.round(cents / 100).toLocaleString("en-US")}`;
}
