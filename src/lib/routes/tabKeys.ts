// Tab row keyboard: Left/Right move and wrap, Home/End jump to the ends. Other keys: null (leave it alone).
export function nextTabIndex(current: number, key: string, count: number): number | null {
  if (count <= 0) return null;
  const from = Math.min(Math.max(current, 0), count - 1);
  switch (key) {
    case "ArrowRight":
      return current >= count ? 0 : (from + 1) % count;
    case "ArrowLeft":
      return current < 0 ? count - 1 : (from - 1 + count) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}
