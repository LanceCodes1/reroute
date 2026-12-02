import { clerkMiddleware } from "@clerk/nextjs/server";

// Clerk runs only where auth is read; public pages never pass through it. No route is blocked here.
export default clerkMiddleware();

export const config = {
  matcher: ["/navigator/:path*", "/sign-in/:path*"],
};
