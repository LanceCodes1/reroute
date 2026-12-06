// Live Ari answers per signed-in user per Pacific day. Both numbers are fixed here, never read from config.
export const ARI_DAILY_LIMIT = 10;
export const ARI_RAISED_DAILY_LIMIT = 50;

// Permission check for the raised limit: the Clerk user id (from auth() on the server) must exactly match an id in
// the comma-separated allowlist (ARI_RAISED_LIMIT_USER_IDS). Missing or garbled config raises nobody.
export function ariDailyLimit({
  userId,
  raisedIds,
}: {
  userId: string | null | undefined;
  raisedIds: string | undefined;
}): number {
  if (typeof userId !== "string" || userId.trim() === "") return ARI_DAILY_LIMIT;
  const listed = (raisedIds ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter((id) => id !== "");
  return listed.includes(userId) ? ARI_RAISED_DAILY_LIMIT : ARI_DAILY_LIMIT;
}
