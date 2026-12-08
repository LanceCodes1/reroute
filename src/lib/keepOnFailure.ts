// U42: a form request that fails on the network (offline, blocked, dropped) returns a fallback state instead of throwing
// to the error page, so the form stays and keeps what was typed. Only network failures (fetch's TypeError) are caught:
// a server error, an old tab after a deploy, and Next's own redirect and notFound still go through as before.
export async function keepOnFailure<S>(run: () => Promise<S>, onFail: () => S): Promise<S> {
  try {
    return await run();
  } catch (err) {
    if (!(err instanceof TypeError)) throw err;
    return onFail();
  }
}

// The answer may have been lost after a save, so the message never claims nothing was saved.
export const offlineMessage = (buttonLabel: string, checkFirst?: string) =>
  `Couldn't reach Reroute, so this may not have been saved. Check your connection${checkFirst ? ` and ${checkFirst}` : ""}, then press ${buttonLabel} again${checkFirst ? " if it isn't there" : ""}.`;
