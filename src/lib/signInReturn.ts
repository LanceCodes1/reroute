// U42: where Sign in sends people back to. Only a path on this site comes back; anything else is dropped (no open redirect).

const SIGN_IN = "/sign-in";
const MAX_LENGTH = 2000;
const BASE = "https://reroute.invalid"; // a placeholder origin, only used to test that a path stays on this site

export const ADMIN_SIGN_IN_HREF = `${SIGN_IN}?${new URLSearchParams({ redirect_url: "/navigator" })}`;

const isSignInPath = (pathname: string) => pathname === SIGN_IN || pathname.startsWith(`${SIGN_IN}/`);

// A same-site path (with its ?query and #hash), or null. Sign-in pages never come back, so there's no loop.
export function safeReturnPath(value: unknown): string | null {
  if (typeof value !== "string" || value.length === 0 || value.length > MAX_LENGTH) return null;
  // Must be a plain path: no scheme, no "//host", no backslash and no control characters (browsers drop tabs and newlines).
  if (!value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(value)) return null;
  let url: URL;
  try {
    url = new URL(value, BASE);
  } catch {
    return null;
  }
  if (url.origin !== BASE || isSignInPath(url.pathname)) return null;
  return url.pathname + url.search + url.hash;
}

const withReturn = (path: string | null) =>
  path && path !== "/" ? `${SIGN_IN}?${new URLSearchParams({ redirect_url: path })}` : SIGN_IN;

// The header link: back to the page you were on. On a sign-in page it keeps that page's own (safe) redirect_url.
export function headerSignInHref(location: { pathname: string; search: string; hash: string }): string {
  if (isSignInPath(location.pathname)) {
    return withReturn(safeReturnPath(new URLSearchParams(location.search).get("redirect_url")));
  }
  return withReturn(safeReturnPath(location.pathname + location.search + location.hash));
}
