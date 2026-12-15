import { NextResponse } from "next/server";
import { after } from "next/server";
import { clerkClient } from "@clerk/nextjs/server";
import { ariUserId } from "@/lib/ariAuth";
import { flyerParticipantsEnabled } from "@/lib/flyer/flyerCap";
import { toCopilotProgram } from "@/lib/copilot/programList";
import { prisma } from "@/lib/prisma";
import { PUBLIC_PROGRAM_WHERE } from "@/lib/programVisibility";
import { createCopilotClient } from "@/lib/copilot/anthropicCopilotClient";
import { copilotDisabled } from "@/lib/copilot/flags";
import { COPILOT_GLOBAL_DAILY_CAP, COPILOT_PER_MINUTE, createLimiter } from "@/lib/copilot/limits";
import { runCopilot } from "@/lib/copilot/runCopilot";
import { signVoice, voiceSigningKey } from "@/lib/voice/voiceToken";

// Ari Copilot: one POST per request. Claude only picks from a fixed action list; this server checks and builds every action.
// Same sign-in approach as Ask Ari (ariUserId works on every page without widening the Clerk proxy).
export const maxDuration = 15;

const limiter = createLimiter({ perMinute: COPILOT_PER_MINUTE, globalPerDay: COPILOT_GLOBAL_DAILY_CAP });

export async function POST(request: Request) {
  if (Number(request.headers.get("content-length") ?? 0) > 4096) return NextResponse.json({ kind: "bad_request" }, { status: 400 }); // a request is a short sentence
  let body: unknown = null;
  try {
    body = await request.json();
  } catch {
    body = null;
  }
  const { FLYER_DROP_DISABLED, FLYER_DROP_PARTICIPANTS_DISABLED } = process.env;
  const result = await runCopilot(
    {
      disabled: copilotDisabled(),
      getUserId: ariUserId,
      getPrograms: async () =>
        (await prisma.program.findMany({ where: PUBLIC_PROGRAM_WHERE, select: { id: true, name: true, status: true, pathType: true, firstPayAfterDays: true }, orderBy: { name: "asc" } })).map(toCopilotProgram),
      getPrivateMetadata: async (id) => (await (await clerkClient()).users.getUser(id)).privateMetadata,
      saveCount: async (id, next) => {
        await (await clerkClient()).users.updateUserMetadata(id, { privateMetadata: { copilot: next } });
      },
      limiter,
      client: createCopilotClient(),
      flyerEnabled: flyerParticipantsEnabled({ FLYER_DROP_DISABLED, FLYER_DROP_PARTICIPANTS_DISABLED }),
      now: () => new Date(),
      defer: (work) => after(work),
    },
    body,
  );
  // Ari talks back (Phase 3): the words Ari produced are signed, so only they can be voiced by /api/ari-voice.
  const voice = result.body.kind === "ok" || result.body.kind === "fallback" ? signVoice(result.body.reply, new Date(), voiceSigningKey()) : null;
  return NextResponse.json(voice ? { ...result.body, voice } : result.body, { status: result.status, headers: { "cache-control": "no-store" } });
}
