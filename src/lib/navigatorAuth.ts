import { auth, currentUser } from "@clerk/nextjs/server";
import { isNavigator } from "@/lib/isNavigator";

// publicMetadata isn't in the session token, so read the user record; null means signed out.
export async function getMetadata(): Promise<unknown> {
  const { userId } = await auth();
  if (!userId) return null;
  return (await currentUser())?.publicMetadata ?? null;
}

export async function navigatorAccess(): Promise<"signed_out" | "forbidden" | "ok"> {
  const { userId } = await auth();
  if (!userId) return "signed_out";
  return isNavigator((await currentUser())?.publicMetadata) ? "ok" : "forbidden";
}
