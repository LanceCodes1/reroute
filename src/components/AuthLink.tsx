"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { SignOutButton, useAuth } from "@clerk/nextjs";
import { headerSignInHref } from "@/lib/signInReturn";

// The address of the page you're on now; "/sign-in" when there's no window (never rendered on the server, see below).
function currentSignInHref(): string {
  return typeof window === "undefined" ? "/sign-in" : headerSignInHref(window.location);
}

// Client-side auth read, so the layout (and static pages like /) never touch request data.
// The link only renders once Clerk has loaded in the browser, so reading window.location here keeps static pages static.
export function AuthLink({ className }: { className: string }) {
  const { isLoaded, isSignedIn } = useAuth();
  const router = useRouter();
  // Next updates the address bar after it renders a new page, so after every render the link's address is re-read.
  const link = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    link.current?.setAttribute("href", currentSignInHref());
  });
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
  // Middle-click and Copy link don't fire onClick, so they re-read the address too.
  const refresh = (e: React.MouseEvent<HTMLAnchorElement>) => e.currentTarget.setAttribute("href", currentSignInHref());
  return (
    <Link
      ref={link}
      onAuxClick={refresh}
      onContextMenu={refresh}
      href={currentSignInHref()}
      className={className}
      onClick={(e) => {
        // The query can change without a re-render (same page, new ?ids), so it's re-read at click time too.
        const fresh = currentSignInHref();
        e.currentTarget.setAttribute("href", fresh);
        if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
          e.preventDefault();
          router.push(fresh);
        }
      }}
    >
      Sign in
    </Link>
  );
}
