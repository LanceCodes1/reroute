import type { Metadata } from "next";
import { Suspense } from "react";
import { SignIn } from "@clerk/nextjs";
import { SIGN_IN_APPEARANCE, SIGN_IN_INTRO } from "@/lib/signInAppearance";

export const metadata: Metadata = { title: "Sign in | Reroute" };

// U42: a bare /sign-in (no redirect_url) lands on / for both sign-in and sign-up. A redirect_url, when Clerk accepts it, wins.
export default function SignInPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center gap-6 bg-background px-4 py-8">
      <p className="w-full rounded-lg border bg-card px-4 py-2 text-sm text-muted-foreground">
        Sample data, not real opportunities.
      </p>
      <p className="w-full text-base text-foreground">{SIGN_IN_INTRO}</p>
      {/* <SignIn> reads the URL (usePathname), which cacheComponents only allows inside Suspense. */}
      <Suspense fallback={<p className="text-muted-foreground">Loading sign-in…</p>}>
        <SignIn fallbackRedirectUrl="/" signUpFallbackRedirectUrl="/" appearance={SIGN_IN_APPEARANCE} />
      </Suspense>
    </main>
  );
}
