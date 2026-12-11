import { clerkMiddleware } from "@clerk/nextjs/server";

// Clerk runs only where auth is read; no route is blocked here.
// /ari is included because the Ask Ari server action POSTs there and calls auth(); without it, signed-in people
// silently get the quick summary. /compare stays (it hosted Ask Ari before U39). /api/flyer-drop: the photo route reads auth(). Flyer Drop v2: /flyer-drop (its send action) and the participant photo route.
export default clerkMiddleware();

export const config = {
  matcher: ["/navigator/:path*", "/sign-in/:path*", "/compare", "/ari", "/api/flyer-drop", "/flyer-drop", "/api/flyer-drop/participant"],
};
