import type { Metadata } from "next";
import { Suspense } from "react";
import { SignIn } from "@clerk/nextjs";

export const metadata: Metadata = { title: "Navigator sign-in | Reroute" };

export default function SignInPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center gap-6 bg-background px-4 py-8">
      <p className="w-full rounded-lg border bg-card px-4 py-2 text-sm text-muted-foreground">
        Sample data, not real opportunities.
      </p>
      {/* <SignIn> reads the URL (usePathname), which cacheComponents only allows inside Suspense. */}
      <Suspense fallback={<p className="text-muted-foreground">Loading sign-in…</p>}>
        <SignIn fallbackRedirectUrl="/navigator" />
      </Suspense>
    </main>
  );
}
