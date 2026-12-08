// U31c: the browser never waits more than 28 s on Ask Ari, and a failed action never replaces the page.
export const ARI_CLIENT_TIMEOUT_MS = 28_000;
export const ARI_TOO_LONG = {
  ok: false,
  message: "Ari is taking too long. Your comparison is still here. Try asking again.",
} as const;

// The action's result, or the too-long message if it throws or runs past 28 s. A late result is dropped.
export function askWithTimeout<T>(call: () => Promise<T>, ms: number = ARI_CLIENT_TIMEOUT_MS): Promise<T | typeof ARI_TOO_LONG> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooLong = new Promise<typeof ARI_TOO_LONG>((resolve) => {
    timer = setTimeout(() => resolve({ ...ARI_TOO_LONG }), ms);
  });
  const answer = (async () => call())()
    .catch(() => ({ ...ARI_TOO_LONG })); // fresh object per ask (the panel's Clear compares by identity); also catches a synchronous throw
  return Promise.race([answer, tooLong]).finally(() => clearTimeout(timer));
}
