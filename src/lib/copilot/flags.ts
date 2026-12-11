// ARI_COPILOT_DISABLED=1 renders nothing and closes the route (read on every request / at build for the layout).
export const copilotDisabled = (value: string | undefined = process.env.ARI_COPILOT_DISABLED): boolean => value === "1";

// /ari?q=… pre-fills Ask Ari's note. Never sent: the person presses Ask. First value, no control characters, at most 300.
export function ariPrefillNote(q: unknown): string {
  const first = Array.isArray(q) ? q[0] : q;
  return typeof first === "string" ? first.replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, 300) : "";
}
