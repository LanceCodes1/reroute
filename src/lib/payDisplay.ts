// Display helper for the pay line (the words and numbers come from formatPay; nothing here changes them).
export type PaySize = "large" | "medium" | "small";

export interface PayDisplay {
  figure: string; // the pay itself, with its unit and extras
  note: string | null; // the trailing "(conditions apply)" / "(conditions may apply)", shown quieter
  size: PaySize;
}

const CONDITIONS_NOTE = /\s*(\(conditions (?:may )?apply\))$/;

// Short figures are the big number; a long non-cash sentence steps down so it doesn't shout.
const LARGE_MAX = 24;
const MEDIUM_MAX = 38;

export function payDisplay(text: string): PayDisplay {
  const trimmed = text.trim();
  if (!trimmed) return { figure: "Not specified", note: null, size: "large" };
  const match = CONDITIONS_NOTE.exec(trimmed);
  const note = match ? match[1] : null;
  const figure = match ? trimmed.slice(0, match.index) : trimmed;
  const size: PaySize = figure.length <= LARGE_MAX ? "large" : figure.length <= MEDIUM_MAX ? "medium" : "small";
  return { figure, note, size };
}
