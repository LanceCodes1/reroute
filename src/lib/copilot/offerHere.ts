// True when an offer's address is the page the person is already on (path and query, compared as parsed addresses).
export function isHere(href: string | null, pathname: string, search: string): boolean {
  if (!href) return false;
  try {
    const a = new URL(href, "https://x.test");
    const b = new URL(pathname + search, "https://x.test");
    return a.pathname === b.pathname && JSON.stringify([...a.searchParams]) === JSON.stringify([...b.searchParams]);
  } catch {
    return false;
  }
}
