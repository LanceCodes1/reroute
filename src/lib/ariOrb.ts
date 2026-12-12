import { parsePicks } from "@/lib/comparePick";
import { safeReturnPath } from "@/lib/signInReturn";

// The Ari orb (Lance, Dec 10): small pure rules for the floating button. The panel itself reuses Ask Ari unchanged.
export const GREETING = "Want me to walk you through it?";
export const GREETED_KEY = "reroute.orbGreeted";

// ARI_ORB_DISABLED=1 renders nothing (read in the layout; a change takes effect on the next deploy).
export const ariOrbDisabled = (value: string | undefined = process.env.ARI_ORB_DISABLED): boolean => value === "1";

// Not shown where Ari already is (/ari), on sign-in, or in the navigator area. Whole path segments only.
const HIDDEN_PREFIXES = ["/ari", "/sign-in", "/navigator"];
export const orbHiddenOn = (pathname: string): boolean => HIDDEN_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));

type Store = Pick<Storage, "getItem" | "setItem"> | null;

// One short greeting per visit (this tab's session), on the landing page only. Blocked storage means no greeting.
export function shouldGreet(pathname: string, storage: Store): boolean {
  if (pathname !== "/") return false;
  try {
    return storage !== null && storage.getItem(GREETED_KEY) !== "1";
  } catch {
    return false;
  }
}
export function markGreeted(storage: Store): void {
  try {
    storage?.setItem(GREETED_KEY, "1");
  } catch {
    // Not remembering is fine.
  }
}

// What the browser proposes to ask about: the comparison's ids on /compare, else 2 or 3 picks from this tab. The server
// checks every id (ariOrbPrograms); nothing here is trusted.
export function candidateIds({ pathname, search, picksRaw }: { pathname: string; search: string; picksRaw: string | null }): string[] {
  if (pathname === "/compare") {
    const raw = new URLSearchParams(search).get("ids");
    if (raw) return raw.split(",").map((id) => id.trim()).filter(Boolean);
  }
  const picks = parsePicks(picksRaw);
  return picks.length >= 2 ? picks : [];
}

// Server side: at most 3 well-formed, distinct ids, or null (then the example trio is used).
const ID_SHAPE = /^[A-Za-z0-9_-]{1,64}$/;
export function validOrbIds(input: unknown): string[] | null {
  if (!Array.isArray(input) || input.length === 0 || input.length > 3) return null;
  const out: string[] = [];
  for (const v of input) {
    if (typeof v !== "string" || !ID_SHAPE.test(v)) return null;
    if (!out.includes(v)) out.push(v);
  }
  return out;
}

// The Compare bar only exists on the Programs pages, and only once something is picked: the orb rides above it there.
export const compareBarShowing = (pathname: string, pickCount: number): boolean =>
  (pathname === "/programs" || pathname.startsWith("/programs/")) && pickCount > 0;

// Sign-in from the panel comes back to this same page (with its ?ids=…); anything unsafe falls back to the landing page.
export const orbReturnTo = (location: { pathname: string; search: string; hash: string }): string =>
  safeReturnPath(location.pathname + location.search + location.hash) ?? "/";
