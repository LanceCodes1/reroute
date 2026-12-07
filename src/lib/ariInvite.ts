// U5: the invite to Ari's full take for signed-out visitors on /compare (display only; the server still decides).
export const ARI_INVITE_LINE = "Sign in to get Ari's take: your answers explained in plain words.";

// Sign in, then come back to the same comparison. Only same-site paths come back (no open redirect).
export function ariSignInHref(returnTo: string): string {
  const safe = returnTo.startsWith("/") && !returnTo.startsWith("//") && !returnTo.includes("\\") ? returnTo : "/compare";
  return `/sign-in?${new URLSearchParams({ redirect_url: safe })}`;
}

// Shown once Clerk has loaded and the visitor is signed out. It steps aside while a quick summary is showing,
// because that answer has its own sign-in link (no duplicate link on the page).
export function showAriInvite({
  isLoaded,
  isSignedIn,
  resultAccess,
}: {
  isLoaded: boolean;
  isSignedIn: boolean | undefined;
  resultAccess: string | null;
}): boolean {
  return isLoaded && isSignedIn === false && resultAccess !== "quick";
}

// Lance (Dec 6): signed out, the invite is the only primary button, so "Ask Ari" (the quick summary) is outline.
// Until Clerk has loaded, or when signed in, it stays the usual primary button.
export function askAriButtonVariant({ isLoaded, isSignedIn }: { isLoaded: boolean; isSignedIn: boolean | undefined }): "default" | "outline" {
  return isLoaded && isSignedIn === false ? "outline" : "default";
}
