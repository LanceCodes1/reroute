import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { auth, currentUser } from "@clerk/nextjs/server";
import { SignOutButton } from "@clerk/nextjs";
import { buttonVariants } from "@/components/ui/button";
import { isNavigator } from "@/lib/isNavigator";

export const metadata: Metadata = { title: "Navigator | Reroute" };

function SignOut() {
  return (
    <SignOutButton>
      <button type="button" className={buttonVariants({ variant: "outline" })}>
        Sign out
      </button>
    </SignOutButton>
  );
}

// Request-time gate: the role is read from Clerk on the server, never trusted from the client.
async function NavigatorGate() {
  const { userId } = await auth();

  if (!userId) {
    return (
      <section className="flex flex-col items-start gap-4">
        <p>Sign in to use navigator tools.</p>
        <Link href="/sign-in" className={buttonVariants()}>
          Sign in
        </Link>
      </section>
    );
  }

  // publicMetadata isn't in the default session token, so fetch the user record.
  const user = await currentUser();

  if (!isNavigator(user?.publicMetadata)) {
    return (
      <section className="flex flex-col items-start gap-4">
        <p>You don&apos;t have navigator access.</p>
        <p className="text-sm text-muted-foreground">
          If you think this is wrong, ask the Reroute team to add the navigator role to your account.
        </p>
        <SignOut />
      </section>
    );
  }

  return (
    <section className="flex flex-col items-start gap-4">
      <h2 className="font-heading text-xl font-semibold">Dashboard</h2>
      <p className="text-muted-foreground">
        Program management and report review are coming next.
      </p>
      <SignOut />
    </section>
  );
}

export default function NavigatorPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 bg-background px-4 py-8">
      <p className="rounded-lg border bg-card px-4 py-2 text-sm text-muted-foreground">
        Sample data, not real opportunities.
      </p>
      <h1 className="font-heading text-3xl font-semibold text-primary">Navigator</h1>
      <Suspense fallback={<p className="text-muted-foreground">Checking sign-in…</p>}>
        <NavigatorGate />
      </Suspense>
    </main>
  );
}
