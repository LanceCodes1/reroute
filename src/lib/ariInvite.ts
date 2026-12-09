// U5, U48: the sign-in card and the panel's two versions on /ari (display only; the server still decides who gets Ari).

// U48 (Lance's words): signed out, two cards; signed in, the typing box.
export const ARI_SIGN_IN_TITLE = "Sign in to unlock Ari's full answers";
export const ARI_SIGN_IN_LINE = "Ask your own question and get an answer about these programs.";
export const ARI_SIGN_IN_BUTTON = "Sign in to ask Ari";
export const ARI_QUICK_TITLE = "No account? Get a quick summary";
export const ARI_QUICK_BUTTON = "Get my quick summary";
export const ARI_NOTE_LABEL = "What do you want to ask Ari?";

// Sign in, then come back to the same page. Only same-site paths come back (no open redirect).
export function ariSignInHref(returnTo: string): string {
  const safe = returnTo.startsWith("/") && !returnTo.startsWith("//") && !returnTo.includes("\\") ? returnTo : "/compare";
  return `/sign-in?${new URLSearchParams({ redirect_url: safe })}`;
}

// If sign-in hasn't loaded after this long, show the signed-out cards so the quick summary still works.
export const ARI_AUTH_WAIT_MS = 8_000;

export type AriPanelMode = "loading" | "signed-out" | "signed-in";

// Neither version shows until Clerk knows who this is, so the wrong one never flashes.
export function ariPanelMode({
  isLoaded,
  isSignedIn,
  waitedTooLong,
}: {
  isLoaded: boolean;
  isSignedIn: boolean | undefined;
  waitedTooLong: boolean;
}): AriPanelMode {
  if (isLoaded) return isSignedIn ? "signed-in" : "signed-out";
  return waitedTooLong ? "signed-out" : "loading";
}

// Lance's tweak (Dec 6): signed out, the invite is the only primary button, so "Ask Ari" (the quick summary) is outline.
// Until Clerk has loaded, or when signed in, it stays the usual primary button.
export function askAriButtonVariant({ isLoaded, isSignedIn }: { isLoaded: boolean; isSignedIn: boolean | undefined }): "default" | "outline" {
  return isLoaded && isSignedIn === false ? "outline" : "default";
}
