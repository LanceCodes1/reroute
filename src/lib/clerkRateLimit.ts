// Pure helpers for the e2e Clerk retry (e2e/helpers/clerkRetry.ts). Clerk Development sometimes answers a page load with its
// own rate-limit JSON instead of our page; tests wait for Retry-After (or 10 s, at most 30 s) and try once more.
export const CLERK_RETRY_FALLBACK_MS = 10_000;
export const CLERK_RETRY_MAX_MS = 30_000;

// A page body that is Clerk's rate-limit answer: JSON with code "too_many_requests" (only the JSON form, so a page that
// merely mentions the word can't trigger a wait).
export function isClerkRateLimited(text: string): boolean {
  return /"code"\s*:\s*"too_many_requests"/.test(text);
}

// An error from a Clerk step on a 429. @clerk/testing's signIn throws "Failed to sign in with email …: <status text>", so on
// a 429 the text is "Too Many Requests" (not the JSON code).
export function isClerkRateLimitError(err: unknown): boolean {
  return /too_many_requests|too many requests|\bstatus code 429\b/i.test(String(err));
}

// Retry-After is either seconds or an HTTP date. Anything unreadable means the 10 s fallback.
export function retryAfterMs(header: string | null | undefined, nowMs: number = Date.now()): number {
  const value = header?.trim();
  if (!value) return CLERK_RETRY_FALLBACK_MS;
  let ms: number;
  if (/^\d+$/.test(value)) ms = Number(value) * 1000;
  else {
    // An HTTP date has a day or month name; a bare "-5" would otherwise parse as a year.
    const at = /[a-z]/i.test(value) ? Date.parse(value) : NaN;
    if (Number.isNaN(at)) return CLERK_RETRY_FALLBACK_MS;
    ms = Math.max(0, at - nowMs);
  }
  return Math.min(ms, CLERK_RETRY_MAX_MS);
}
