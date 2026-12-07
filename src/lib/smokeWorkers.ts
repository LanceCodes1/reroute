// How many Playwright workers a smoke run uses. Remote sites (preview, production) get 2: with Playwright's default (half the CPU cores, 5 on a 10-core Mac), the big suite
// tripped Clerk's Development rate limit on the L3 production smoke (Dec 6, 2026). Local runs keep Playwright's default
// (undefined).
export const REMOTE_SMOKE_WORKERS = 2;

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

export function smokeWorkers(smokeUrl: string | undefined): number | undefined {
  if (!smokeUrl) return undefined;
  let host: string;
  try {
    host = new URL(smokeUrl).hostname;
  } catch {
    return undefined;
  }
  return LOCAL_HOSTS.has(host) ? undefined : REMOTE_SMOKE_WORKERS;
}
