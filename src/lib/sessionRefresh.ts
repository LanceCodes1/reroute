// Ari orb: pages without Clerk's proxy never refresh the short-lived session cookie, so right before the orb sends a question
// the browser asks Clerk for a fresh token (clerk-js writes it back to __session). A failure or a slow Clerk changes nothing:
// the question is sent anyway, exactly as before.
export const SESSION_REFRESH_MS = 3_000;

type GetToken = (options: { skipCache: boolean }) => Promise<string | null>;

export async function refreshSession(getToken: GetToken, limitMs: number = SESSION_REFRESH_MS): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      Promise.resolve().then(() => getToken({ skipCache: true })),
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, limitMs);
      }),
    ]);
  } catch {
    // Keep today's behavior: ask anyway.
  } finally {
    clearTimeout(timer);
  }
}
