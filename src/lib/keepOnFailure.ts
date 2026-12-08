import { unstable_rethrow } from "next/navigation";

// U42: a form request that never reaches the server (offline, blocked, dropped) returns a fallback state instead of
// throwing to the error page, so the form stays and keeps what was typed. Next's own redirect and notFound still go through.
export async function keepOnFailure<S>(run: () => Promise<S>, onFail: () => S): Promise<S> {
  try {
    return await run();
  } catch (err) {
    unstable_rethrow(err);
    return onFail();
  }
}

export const offlineMessage = (buttonLabel: string) =>
  `Couldn't reach Reroute, so nothing was saved. Check your connection, then press ${buttonLabel} again.`;
