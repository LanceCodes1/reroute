import { NextResponse } from "next/server";
import { auth, clerkClient, currentUser } from "@clerk/nextjs/server";
import { flyerDropEnabled } from "@/lib/flyer/flyerCap";
import { createFlyerClient } from "@/lib/flyer/flyerClient";
import { readFlyer, type FlyerResult } from "@/lib/flyer/readFlyer";

// Flyer Drop: a navigator's flyer photo → an AI draft for the Add program form. Nothing is saved here but the
// navigator's daily count (Clerk private metadata). The image stays in memory for this request only.
// Node is the default runtime (a "runtime" setting isn't allowed with cacheComponents).
export const maxDuration = 30;

const json = (r: FlyerResult) => NextResponse.json(r.body, { status: r.status, headers: { "cache-control": "no-store" } });

export async function POST(request: Request) {
  // Off switch first, read on every request: no sign-in check, no body read, no Claude call.
  if (!flyerDropEnabled(process.env.FLYER_DROP_DISABLED)) {
    return json({ status: 404, body: { ok: false, reason: "off", message: "Flyer Drop is off right now." } });
  }

  let file: { bytes: Uint8Array } | null = null;
  try {
    const photo = (await request.formData()).get("photo");
    if (photo instanceof Blob) file = { bytes: new Uint8Array(await photo.arrayBuffer()) };
  } catch {
    file = null; // not a form upload: treated as "no photo"
  }

  const result = await readFlyer(
    {
      disabled: false,
      // The role and the count come from Clerk on the server, never from the request.
      getCaller: async () => {
        const { userId } = await auth();
        if (!userId) return null;
        const user = await currentUser();
        return { userId, metadata: user?.publicMetadata ?? null, privateMetadata: user?.privateMetadata ?? null };
      },
      saveCount: async (userId, next) => {
        await (await clerkClient()).users.updateUserMetadata(userId, { privateMetadata: { flyerDrop: next } });
      },
      client: createFlyerClient(),
      now: () => new Date(),
    },
    file,
  );
  // Reason codes only: never the image, the flyer's words or the draft.
  if (!result.body.ok && result.status >= 500) console.warn(`[flyer] ${result.body.reason}`);
  return json(result);
}

export function GET() {
  return new NextResponse(null, { status: 405, headers: { allow: "POST" } });
}
