export type StorageCookie = {
  name: string;
  value: string;
  domain: string;
  path: string;
  expires: number;
  httpOnly: boolean;
  secure: boolean;
  sameSite: "Strict" | "Lax" | "None";
};

// Where the global setup stores the preview's bypass cookie (Playwright storageState). node_modules is git-ignored.
export const PREVIEW_STATE_FILE = "node_modules/.cache/reroute-e2e/preview-state.json";

// Only https Vercel preview hosts sit behind Vercel Authentication. (A protected preview on a custom domain isn't
// covered: it needs its own check here.) Local, production and any lookalike host
// never get the bypass, so the secret is never sent anywhere else.
export function needsBypass(smokeUrl: string | undefined): boolean {
  if (!smokeUrl) return false;
  let url: URL;
  try {
    url = new URL(smokeUrl);
  } catch {
    return false;
  }
  return url.protocol === "https:" && url.hostname.endsWith(".vercel.app");
}

// Turns Set-Cookie header lines into Playwright storage-state cookies. Every cookie is pinned to `host`
// (any Domain attribute is ignored), so the browser only sends it to that one host.
export function cookiesFromSetCookie(setCookie: string[], host: string, nowMs: number): StorageCookie[] {
  const cookies: StorageCookie[] = [];
  for (const line of setCookie) {
    const [pair, ...attrs] = line.split(";").map((part) => part.trim());
    const eq = pair.indexOf("=");
    if (eq <= 0) continue; // no "=", or an empty name

    let path = "/";
    let maxAge: number | null = null;
    let expiresAt: number | null = null;
    let httpOnly = false;
    let secure = false;
    let sameSite: StorageCookie["sameSite"] = "Lax";

    for (const attr of attrs) {
      const i = attr.indexOf("=");
      const key = (i === -1 ? attr : attr.slice(0, i)).toLowerCase();
      const val = i === -1 ? "" : attr.slice(i + 1);
      if (key === "path" && val) path = val;
      else if (key === "max-age" && /^-?\d+$/.test(val)) maxAge = Number(val);
      else if (key === "expires") {
        const t = Date.parse(val);
        if (!Number.isNaN(t)) expiresAt = t;
      } else if (key === "httponly") httpOnly = true;
      else if (key === "secure") secure = true;
      else if (key === "samesite") {
        const v = val.toLowerCase();
        sameSite = v === "none" ? "None" : v === "strict" ? "Strict" : "Lax";
      }
    }

    // Max-Age wins over Expires; no valid lifetime means a session cookie (-1).
    const expires =
      maxAge !== null ? Math.floor(nowMs / 1000) + maxAge : expiresAt !== null ? Math.floor(expiresAt / 1000) : -1;

    cookies.push({ name: pair.slice(0, eq), value: pair.slice(eq + 1), domain: host, path, expires, httpOnly, secure, sameSite });
  }
  return cookies;
}

export type BypassOutcome = "cookie" | "unprotected" | "failed";

// What the bypass request means. Vercel answers a good secret with a 307 and a cookie; a preview with protection
// off answers 200 with no cookie; anything else (login redirect, 401, 403, 5xx) is a bad secret or a broken preview.
export function bypassOutcome(status: number, cookieCount: number): BypassOutcome {
  const ok = status >= 200 && status < 300;
  const sameUrlRedirect = status === 307 || status === 308;
  if (cookieCount > 0 && (ok || sameUrlRedirect)) return "cookie";
  if (cookieCount === 0 && ok) return "unprotected";
  return "failed";
}
