import { clerkMiddleware } from "@clerk/nextjs/server";

// Clerk runs only where auth is read; no route is blocked here.
// /compare is included because the Ask Ari server action POSTs there and calls auth().
export default clerkMiddleware();

export const config = {
  matcher: ["/navigator/:path*", "/sign-in/:path*", "/compare"],
};
