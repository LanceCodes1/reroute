// Lance, Dec 10: the percent behind "X of Y", shown only on hover, tap or focus on the Compare "Where it led" figure.
// Whole numbers, halves up, in integer math (no float drift at exact halves). Never says 0% when someone got a job, or
// 100% when someone didn't. Returns null when there is nothing honest to show (0 of 0, bad counts).
export function aboutPercent(count: number, total: number): string | null {
  if (!Number.isInteger(count) || !Number.isInteger(total) || total <= 0 || count < 0 || count > total) return null;
  const rounded = Math.floor((200 * count + total) / (2 * total));
  if (rounded === 0 && count > 0) return "under 1%";
  if (rounded === 100 && count < total) return "over 99%";
  return `about ${rounded}%`;
}
