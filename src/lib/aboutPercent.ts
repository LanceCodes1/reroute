// Lance, Dec 10: the percent behind "X of Y" on the Compare "Where it led" figure (Dec 11: now shown on screen).
// Whole numbers, halves up, in integer math (no float drift at exact halves). Never says 0% when someone got a job, or
// 100% when someone didn't. Returns null when there is nothing honest to show (0 of 0, bad counts).
export function aboutPercent(count: number, total: number): string | null {
  const p = wholePercent(count, total);
  return p && /^\d/.test(p) ? `about ${p}` : p;
}

// Lance, Dec 11 (b-chart-read): the visible percent, "86%". Same rounding and edges, no "about".
export function wholePercent(count: number, total: number): string | null {
  if (!Number.isInteger(count) || !Number.isInteger(total) || total <= 0 || count < 0 || count > total) return null;
  const rounded = Math.floor((200 * count + total) / (2 * total));
  if (rounded === 0 && count > 0) return "under 1%";
  if (rounded === 100 && count < total) return "over 99%";
  return `${rounded}%`;
}

// The Where it led figure as shown: "6 of 7 (86%)". No counts (e.g. "Not enough reports yet."), no percent.
export function whereItLedLabel(item: { value: string; share: { count: number; total: number } | null }): string {
  const { count, percent } = whereItLedParts(item);
  return count + (percent ?? "");
}

// Lance, Dec 13: the same label in two parts, so "X of Y" can stay bold and " (N%)" be drawn muted. Joined, they are
// exactly whereItLedLabel.
export function whereItLedParts(item: { value: string; share: { count: number; total: number } | null }): {
  count: string;
  percent: string | null;
} {
  const p = item.share && wholePercent(item.share.count, item.share.total);
  return { count: item.value, percent: p ? ` (${p})` : null };
}
