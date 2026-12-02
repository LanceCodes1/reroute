"use client";

import Link from "next/link";
import { SignOutButton, useAuth } from "@clerk/nextjs";

// Client-side auth read, so the layout (and static pages like /) never touch request data.
export function AuthLink({ className }: { className: string }) {
  const { isLoaded, isSignedIn } = useAuth();
  if (!isLoaded) return <span aria-hidden className={`${className} inline-block min-w-16`}>&nbsp;</span>;
  if (isSignedIn) {
    return (
      <SignOutButton>
        <button type="button" className={className}>
          Sign out
        </button>
      </SignOutButton>
    );
  }
  return (
    <Link href="/sign-in" className={className}>
      Sign in
    </Link>
  );
}
