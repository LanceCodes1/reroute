export type AriAccess = "live" | "quick" | "over_limit";

export interface CanAskAriInput {
  signedIn: boolean;
  asksToday: number;
  limit: number;
}

const isCount = (n: number) => Number.isSafeInteger(n) && n >= 0;

// Permission check for live Ari: signed out → quick summary; signed in → live until the daily limit.
// Bad counts or limits fail closed (no live call).
export function canAskAri({ signedIn, asksToday, limit }: CanAskAriInput): AriAccess {
  if (signedIn !== true) return "quick";
  if (!isCount(asksToday) || !isCount(limit)) return "over_limit";
  return asksToday < limit ? "live" : "over_limit";
}
