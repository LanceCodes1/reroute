import type { PageView } from "@/lib/persona/types";

// The read-only guard (Lance, Dec 11): prod shares one database and Ari has limits, so the agent may look and navigate,
// never write or ask. The spec also aborts every non-GET request to the site, so this is the first of two locks.

// Write words: blocked on any element, link or button.
const WRITE = /\b(send(?! (a|its) flyer)|approve|reject|delete|submit|save|add program|un-?retire|unretire|retire|sign out|log out)\b/i;
// Asking Ari, using a photo, or a sample flyer (each makes a real Claude call): blocked on anything but a link.
const ASK = /\b(ask|take or choose a photo|sample flyer)\b/i;
// Fields that are an ask, a sign-in, or personal.
const NO_TYPE = /\b(ask|ari|question|situation|email|password|code|phone|name)\b/i;

export type GuardResult = { ok: true } | { ok: false; reason: string };

export function checkAction(action: { action: string; target?: number }, view: PageView): GuardResult {
  if (action.action !== "click" && action.action !== "type") return { ok: true };
  const el = view.elements.find((e) => e.id === action.target);
  if (!el) return { ok: false, reason: "no such element on this page" };
  if (el.disabled) return { ok: false, reason: "disabled" };
  if (el.role === "file") return { ok: false, reason: "file inputs are never used" };
  if (WRITE.test(el.name)) return { ok: false, reason: `"${el.name}" would write (read-only run)` };

  const isLink = el.role === "link";
  if (isLink && el.external) return { ok: false, reason: "leaves the site" };
  // Sign-in and sign-up pages: look, don't touch (no Clerk attempts).
  const path = safePath(view.url);
  if (/^\/sign-(in|up)\b/.test(path) && !isLink) return { ok: false, reason: "sign-in forms are off limits" };
  // On the Ari page every button is an ask (the suggested questions are buttons).
  if (/^\/ari\b/.test(path) && !isLink) return { ok: false, reason: "Ari asks are off limits" };
  if (!isLink && ASK.test(el.name)) return { ok: false, reason: `"${el.name}" would call Claude (read-only run)` };

  if (action.action === "type") {
    if (!/^(textbox|searchbox|combobox)$/.test(el.role)) return { ok: false, reason: "not a text field" };
    if (NO_TYPE.test(el.name)) return { ok: false, reason: `typing into "${el.name}" is off limits` };
  }
  return { ok: true };
}

function safePath(url: string): string {
  try {
    return new URL(url).pathname;
  } catch {
    return "";
  }
}
