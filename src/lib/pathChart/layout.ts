// Label layout helpers for the chart's right margin. Pure.

// Spreads labels vertically so none is closer than minGap, keeping their order. Positions stay in [min, max].
export function spreadLabels(desired: number[], minGap: number, min: number, max: number): number[] {
  const order = desired.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y || a.i - b.i);
  const pos = order.map((o) => Math.min(Math.max(o.y, min), max));
  for (let k = 1; k < pos.length; k++) pos[k] = Math.max(pos[k], pos[k - 1] + minGap); // push down
  for (let k = pos.length - 1; k >= 0; k--) {
    pos[k] = Math.min(pos[k], k === pos.length - 1 ? max : pos[k + 1] - minGap); // pull back up from the bottom
  }
  const out = new Array<number>(desired.length);
  order.forEach((o, k) => (out[o.i] = pos[k]));
  return out;
}

// Greedy word wrap into at most maxLines lines; the last line is cut with an ellipsis if text is left over.
export function wrapLabel(text: string, maxChars: number, maxLines: number): string[] {
  let rest = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  while (rest.length > 0) {
    const remaining = rest.join(" ");
    if (lines.length === maxLines - 1 || rest[0].length > maxChars) {
      lines.push(remaining.length <= maxChars ? remaining : `${remaining.slice(0, maxChars - 1).trimEnd()}…`);
      break;
    }
    let line = rest[0];
    let used = 1;
    while (used < rest.length && `${line} ${rest[used]}`.length <= maxChars) line += ` ${rest[used++]}`;
    lines.push(line);
    rest = rest.slice(used);
  }
  return lines;
}
