import { auth, clerkClient } from "@clerk/nextjs/server";
import { headers } from "next/headers";

// Ari orb: Ask Ari can now run from any page. Clerk's proxy only covers a few paths (src/proxy.ts), and on any other page
// auth() throws "can't detect usage of clerkMiddleware()". Then the session is read straight from this request's cookies.
// Same Clerk check, same server-side decision; the id never comes from the form.
export const NO_MIDDLEWARE = /can't detect usage of clerkMiddleware/i;

export type AuthDeps = {
  auth: () => Promise<{ userId: string | null }>;
  fromRequest: () => Promise<string | null>;
};

export async function resolveUserId(deps: AuthDeps): Promise<string | null> {
  try {
    return (await deps.auth()).userId;
  } catch (error) {
    if (!(error instanceof Error) || !NO_MIDDLEWARE.test(error.message)) throw error; // any other failure is not hidden
  }
  return deps.fromRequest();
}

async function userIdFromRequest(): Promise<string | null> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!host) return null;
  const request = new Request(`${h.get("x-forwarded-proto") ?? "https"}://${host}/`, { headers: new Headers(h) });
  const state = await (await clerkClient()).authenticateRequest(request, { acceptsToken: "session_token" });
  return state.isSignedIn ? state.toAuth().userId : null;
}

export const ariUserId = () => resolveUserId({ auth: () => auth(), fromRequest: userIdFromRequest });
