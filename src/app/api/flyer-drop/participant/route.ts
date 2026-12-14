import { NextResponse } from "next/server";
import { auth, clerkClient, currentUser } from "@clerk/nextjs/server";
import { PARTICIPANT_POLICY, flyerParticipantsEnabled, flyerPolicyFor } from "@/lib/flyer/flyerCap";
import { createFlyerClient } from "@/lib/flyer/flyerClient";
import { readFlyer, type FlyerDeps, type FlyerResult } from "@/lib/flyer/readFlyer";
import { MAX_FLYER_BYTES } from "@/lib/flyer/flyerImage";

// Flyer Drop v2: a signed-in participant's flyer photo → an AI draft they check and send to a navigator. Nothing is
// saved here but their daily count (Clerk private metadata, its own key). The image stays in memory for this request.
export const maxDuration = 30;

const json = (r: FlyerResult) => NextResponse.json(r.body, { status: r.status, headers: { "cache-control": "no-store" } });

// One reading at a time per person on this server (a double tap can't run two AI calls).
const reading = new Set<string>();
const UPLOAD_LIMIT = MAX_FLYER_BYTES + 64 * 1024;

export async function POST(request: Request) {
  // Off switches first, read on every request: no sign-in check, no body read, no AI call.
  const { FLYER_DROP_DISABLED, FLYER_DROP_PARTICIPANTS_DISABLED } = process.env;
  if (!flyerParticipantsEnabled({ FLYER_DROP_DISABLED, FLYER_DROP_PARTICIPANTS_DISABLED })) {
    return json({ status: 404, body: { ok: false, reason: "off", message: "Flyer Drop is off right now." } });
  }
  if (Number(request.headers.get("content-length") ?? 0) > UPLOAD_LIMIT) {
    return json({ status: 413, body: { ok: false, reason: "too_big", message: "That photo is too big. Try a smaller one (under 4 MB)." } });
  }

  // Sign-in and the count come from Clerk on the server, never from the request. Checked before the upload is read.
  const { userId } = await auth();
  const user = userId ? await currentUser() : null;
  const caller = userId ? { userId, metadata: user?.publicMetadata ?? null, privateMetadata: user?.privateMetadata ?? null } : null;
  const deps: FlyerDeps = {
    disabled: false,
    // 3 a day, or 50 for an id on the server's raised list (Lance, Dec 13).
    policy: flyerPolicyFor(PARTICIPANT_POLICY, { userId, raisedIds: process.env.FLYER_RAISED_LIMIT_USER_IDS }),
    getCaller: async () => caller,
    // Only this key is written, so a navigator's own count (flyerDrop) is never touched.
    saveCount: async (id, next) => {
      await (await clerkClient()).users.updateUserMetadata(id, { privateMetadata: { [PARTICIPANT_POLICY.key]: next } });
    },
    client: createFlyerClient(),
    now: () => new Date(),
  };
  if (!caller) return json(await readFlyer(deps, null)); // 401, body unread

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
      file = null;
    }
    const result = await readFlyer(deps, file);
    // Reason codes only: never the image, the flyer's words or the draft.
    if (!result.body.ok && result.status >= 500) console.warn(`[flyer:participant] ${result.body.reason}`);
    return json(result);
  } finally {
    reading.delete(caller.userId);
  }
}

export function GET() {
  return new NextResponse(null, { status: 405, headers: { allow: "POST" } });
}
