import { NextResponse } from "next/server";
import { clerkClient } from "@clerk/nextjs/server";
import { ariUserId } from "@/lib/ariAuth";
import { createLimiter } from "@/lib/copilot/limits";
import { createElevenLabsClient } from "@/lib/voice/elevenLabsClient";
import { voiceDisabled } from "@/lib/voice/flags";
import { VOICE_GLOBAL_DAILY_CAP, VOICE_PER_MINUTE } from "@/lib/voice/limits";
import { runVoice } from "@/lib/voice/runVoice";
import { verifyVoice, voiceSigningKey } from "@/lib/voice/voiceToken";

// Ari talks back (Phase 3): one POST per spoken Copilot reply. Server side only; the ElevenLabs key never leaves the server.
// Any answer other than audio tells the browser to use its own voice (or stay silent), and the caption is always shown.
export const maxDuration = 10;

const limiter = createLimiter({ perMinute: VOICE_PER_MINUTE, globalPerDay: VOICE_GLOBAL_DAILY_CAP });

export async function POST(request: Request) {
  if (Number(request.headers.get("content-length") ?? 0) > 2048) return NextResponse.json({ kind: "bad_request" }, { status: 400 }); // one short sentence
  let body: unknown = null;
  try {
    const raw = await request.text();
    body = raw.length > 2048 ? null : JSON.parse(raw); // also capped when no length header was sent
  } catch {
    body = null;
  }
  const result = await runVoice(
    {
      disabled: voiceDisabled(),
      getUserId: ariUserId,
      getPrivateMetadata: async (id) => (await (await clerkClient()).users.getUser(id)).privateMetadata,
      saveCount: async (id, next) => {
        await (await clerkClient()).users.updateUserMetadata(id, { privateMetadata: { voice: next } });
      },
      limiter,
      client: createElevenLabsClient(),
      now: () => new Date(),
      verifyToken: (token, text, now) => verifyVoice(token, text, now, voiceSigningKey()),
    },
    body,
  );
  if (result.body.kind === "audio") {
    return new Response(result.body.audio, { status: 200, headers: { "content-type": "audio/mpeg", "cache-control": "no-store" } });
  }
  return NextResponse.json(result.body, { status: result.status, headers: { "cache-control": "no-store" } });
}
