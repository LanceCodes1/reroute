"use server";

import { auth } from "@clerk/nextjs/server";
import { askAri, backup, quickAnswer, type AriResult } from "@/lib/ari/askAri";
import { createAriClient } from "@/lib/ari/anthropicClient";
import { toAriInput, type AriInput } from "@/lib/ari/ariInput";
import { ARI_DAILY_LIMIT, ariDailyLimit } from "@/lib/ari/ariDailyLimit";
import { canAskAri, type AriAccess } from "@/lib/ari/canAskAri";
import { parseTapAnswers } from "@/lib/ari/tapAnswers";
import { loadComparison } from "@/lib/loadComparison";
import { prisma } from "@/lib/prisma";
import { startOfPacificDay } from "@/lib/startOfPacificDay";

export type AskAriState =
  | null
  | { ok: true; result: AriResult; access: AriAccess; dailyLimit: number }
  | { ok: false; message: string };

const LOAD_FAILED = "Ari couldn't load this comparison. Refresh the page and try again.";

// The server rebuilds the comparison from the ids; numbers from the browser are never trusted.
export async function askAriAction(_prev: AskAriState, formData: FormData): Promise<AskAriState> {
  const ids = String(formData.get("ids") ?? "");
  const note = String(formData.get("note") ?? ""); // passed to askAri only; never stored or logged

  let loaded: Awaited<ReturnType<typeof loadComparison>>;
  try {
    loaded = await loadComparison(ids);
  } catch {
    return { ok: false, message: LOAD_FAILED };
  }
  if (loaded.kind !== "ok") return { ok: false, message: LOAD_FAILED };

  // One input for Ari, the guard and the fallback: server-computed facts plus the tap answers (fixed values only).
  let input: AriInput;
  try {
    input = toAriInput(loaded.comparison, loaded.projection, parseTapAnswers(formData));
  } catch {
    return { ok: false, message: LOAD_FAILED };
  }
  const reply = (result: AriResult, access: AriAccess, dailyLimit = ARI_DAILY_LIMIT): AskAriState => ({
    ok: true,
    result,
    access,
    dailyLimit,
  });

  // Permission is decided here on the server: the session comes from Clerk, never from the form.
  let userId: string | null = null;
  try {
    userId = (await auth()).userId;
  } catch {
    console.warn("[ari] auth_failed"); // Clerk unreachable: treat as signed out (quick summary, no model call)
    userId = null;
  }
  if (!userId) return reply(quickAnswer(input), canAskAri({ signedIn: false, asksToday: 0, limit: ARI_DAILY_LIMIT }));

  // Daily limit per Pacific day, counting every model attempt (ari + backup): 10, or 50 for user ids on the
  // server-side allowlist. The id comes from Clerk's auth(), never from the form.
  const limit = ariDailyLimit({ userId, raisedIds: process.env.ARI_RAISED_LIMIT_USER_IDS });

  // Reserve a row first, then count the others, so simultaneous asks can't both slip under the limit.
  let askId: string | undefined;
  let access: AriAccess;
  try {
    const reserved = await prisma.ariAsk.create({ data: { userId, source: "ari" }, select: { id: true } });
    askId = reserved.id;
    const asksToday = await prisma.ariAsk.count({
      where: {
        userId,
        id: { not: askId },
        source: { in: ["ari", "backup"] },
        createdAt: { gte: startOfPacificDay(new Date()) },
      },
    });
    access = canAskAri({ signedIn: true, asksToday, limit });
  } catch {
    // Fail closed: if the limit can't be checked, no model call; un-charge the reserved row if there is one.
    if (askId) await prisma.ariAsk.update({ where: { id: askId }, data: { source: "quick" } }).catch(() => {});
    return reply(backup(input, "limit_check_failed"), "live", limit);
  }

  if (access !== "live") {
    await prisma.ariAsk.update({ where: { id: askId }, data: { source: "quick" } }).catch(() => {});
    return reply(quickAnswer(input), access, limit);
  }

  const result = await askAri(input, note, createAriClient());
  // The reserved row already counts; only its label changes, so a failed update is harmless.
  await prisma.ariAsk.update({ where: { id: askId }, data: { source: result.source } }).catch(() => {});
  return reply(result, "live", limit);
}
