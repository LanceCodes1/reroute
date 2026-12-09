export interface Size {
  width: number;
  height: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(v, hi));

// Keeps the tooltip fully inside the chart box (it clips on every side): centered and above the marker,
// flipped below when the top is too close, clamped at the sides. Pixel coordinates within the box. R2: rightLimit (the
// plot's right edge) keeps it off the program labels in the chart's right margin.
export function placeTooltip(
  anchor: { x: number; y: number },
  box: Size,
  tip: Size,
  gap = 12,
  pad = 4,
  rightLimit = box.width,
): { left: number; top: number; side: "above" | "below" } {
  const right = Math.min(box.width, rightLimit);
  const left = Math.max(pad, clamp(anchor.x - tip.width / 2, pad, right - tip.width - pad));
  const above = anchor.y - gap - tip.height;
  if (above >= pad) return { left, top: above, side: "above" };
  const below = anchor.y + gap;
  if (below + tip.height <= box.height - pad) return { left, top: below, side: "below" };
  // Neither side fits: pin it inside the box.
  return { left, top: Math.max(pad, box.height - tip.height - pad), side: "below" };
}
