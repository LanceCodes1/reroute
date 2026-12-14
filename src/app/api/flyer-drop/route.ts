import { NextResponse } from "next/server";
import { auth, clerkClient, currentUser } from "@clerk/nextjs/server";
import { NAVIGATOR_POLICY, flyerDropEnabled, flyerPolicyFor } from "@/lib/flyer/flyerCap";
import { createFlyerClient } from "@/lib/flyer/flyerClient";
import { readFlyer, type FlyerDeps, type FlyerResult } from "@/lib/flyer/readFlyer";
import { MAX_FLYER_BYTES } from "@/lib/flyer/flyerImage";
import { isNavigator } from "@/lib/isNavigator";

// Flyer Drop: a navigator's flyer photo → an AI draft for the Add program form. Nothing is saved here but the
// navigator's daily count (Clerk private metadata). The image stays in memory for this request only.
// Node is the default runtime (a "runtime" setting isn't allowed with cacheComponents).
export const maxDuration = 30;

const json = (r: FlyerResult) => NextResponse.json(r.body, { status: r.status, headers: { "cache-control": "no-store" } });

// One flyer at a time per navigator on this server (review fix): a double tap or a burst can't run several Claude calls
// past the daily count. Across servers a small overshoot of the cap is possible and accepted.
const reading = new Set<string>();
const UPLOAD_LIMIT = MAX_FLYER_BYTES + 64 * 1024; // the photo plus the form's own wrapping

export async function POST(request: Request) {
  // Off switch first, read on every request: no sign-in check, no body read, no Claude call.
  if (!flyerDropEnabled(process.env.FLYER_DROP_DISABLED)) {
    return json({ status: 404, body: { ok: false, reason: "off", message: "Flyer Drop is off right now." } });
  }
  // A declared size over the limit is refused before anything is read (review fix).
  if (Number(request.headers.get("content-length") ?? 0) > UPLOAD_LIMIT) {
    return json({ status: 413, body: { ok: false, reason: "too_big", message: "That photo is too big. Try a smaller one (under 4 MB)." } });
  }

  // The role and the count come from Clerk on the server, never from the request. Checked before the upload is read.
  const { userId } = await auth();
  const user = userId ? await currentUser() : null;
  const caller = userId ? { userId, metadata: user?.publicMetadata ?? null, privateMetadata: user?.privateMetadata ?? null } : null;
  const deps: FlyerDeps = {
    disabled: false,
    // 20 a day, or 50 for an id on the server's raised list (Lance, Dec 13). Navigator-only either way.
    policy: flyerPolicyFor(NAVIGATOR_POLICY, { userId, raisedIds: process.env.FLYER_RAISED_LIMIT_USER_IDS }),
    getCaller: async () => caller,
    saveCount: async (id, next) => {
      await (await clerkClient()).users.updateUserMetadata(id, { privateMetadata: { flyerDrop: next } });
    },
    client: createFlyerClient(),
    now: () => new Date(),
  };
  if (!caller || !isNavigator(caller.metadata)) return json(await readFlyer(deps, null)); // 401 or 403, body unread

  if (reading.has(caller.userId)) {
    return json({ status: 429, body: { ok: false, reason: "busy", message: "Still reading your last flyer. Try again in a moment." } });
  }
  reading.add(caller.userId);
  try {
    let file: { bytes: Uint8Array } | null = null;
    try {
      const photo = (await request.formData()).get("photo");
      if (photo instanceof Blob) file = { bytes: new Uint8Array(await photo.arrayBuffer()) };
    } catch {
      file = null; // not a form upload: treated as "no photo"
    }
    const result = await readFlyer(deps, file);
    // Reason codes only: never the image, the flyer's words or the draft.
    // One safe line: the reason, plus Claude's error type and status when Claude failed.
    if (!result.body.ok && result.status >= 500) console.warn(`[flyer] ${result.body.reason}${result.log ? ` ${result.log}` : ""}`);
    return json(result);
  } finally {
    reading.delete(caller.userId);
  }
}

export function GET() {
  return new NextResponse(null, { status: 405, headers: { allow: "POST" } });
}
