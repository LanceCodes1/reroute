"use server";

import { after } from "next/server";
import { ariUserId } from "@/lib/ariAuth";
import { ARI_TIMEOUT_MS, askAri, backup, quickAnswer, type AriResult } from "@/lib/ari/askAri";
import { ACTION_DEADLINE_MS, ActionDeadline, beforeDeadline } from "@/lib/ari/actionDeadline";
import { createAriClient } from "@/lib/ari/anthropicClient";
import { toAriInput, type AriInput } from "@/lib/ari/ariInput";
import { ruleLines } from "@/lib/ari/ruleLines";
import { outcomeLines } from "@/lib/ari/outcomeLines";
import { ARI_DAILY_LIMIT, ariDailyLimit } from "@/lib/ari/ariDailyLimit";
import { canAskAri, type AriAccess } from "@/lib/ari/canAskAri";
import { parseTapAnswers } from "@/lib/ari/tapAnswers";
import { loadComparison } from "@/lib/loadComparison";
import { prisma } from "@/lib/prisma";
import { startOfPacificDay } from "@/lib/startOfPacificDay";

export type AskAriState =
  | null
  | { ok: true; result: AriResult; access: AriAccess; dailyLimit: number; outcomes: Record<string, string>; rules: Record<string, string> }
  | { ok: false; message: string };

const LOAD_FAILED = "Ari couldn't load this comparison. Refresh the page and try again.";

// Runs a write after the answer is sent, so the visitor never waits on it (U31c). after() needs a request scope;
// without one the write still runs, just not awaited.
function afterAnswer(write: () => Promise<unknown>): void {
  const task = () => write().catch(() => {});
  try {
    after(task);
  } catch {
    void task();
  }
}

// The server rebuilds the comparison from the ids; numbers from the browser are never trusted.
// One 24 s deadline covers every step (U31c): past it, the backup (or LOAD_FAILED before the comparison loads).
export async function askAriAction(_prev: AskAriState, formData: FormData): Promise<AskAriState> {
  const deadlineAt = Date.now() + ACTION_DEADLINE_MS;
  const ids = String(formData.get("ids") ?? "");
  const note = String(formData.get("note") ?? ""); // passed to askAri only; never stored or logged

  let loaded: Awaited<ReturnType<typeof loadComparison>>;
  try {
    loaded = await beforeDeadline(loadComparison(ids), deadlineAt, "load");
  } catch (error) {
    if (error instanceof ActionDeadline) console.warn("[ari] action_deadline:load");
    return { ok: false, message: LOAD_FAILED };
  }
  if (loaded.kind !== "ok") return { ok: false, message: LOAD_FAILED };

  // One input for Ari, the guard and the fallback: server-computed facts plus the tap answers (fixed values only).
  let input: AriInput;
  try {
    input = toAriInput(loaded.comparison, loaded.projection, parseTapAnswers(formData), loaded.details);
  } catch {
    return { ok: false, message: LOAD_FAILED };
  }
  // Every answer (Ari, backup, quick) carries the server's outcome line per program (U33): code owns the count.
  const outcomes = outcomeLines(input);
  const rules = ruleLines(input); // U33c: code owns the rules, word for word
  const reply = (result: AriResult, access: AriAccess, dailyLimit = ARI_DAILY_LIMIT): AskAriState => ({
    ok: true,
    result,
    access,
    dailyLimit,
    outcomes,
    rules,
  });

  let askId: string | undefined;
  let limit = ARI_DAILY_LIMIT;
  try {
    // Permission is decided here on the server: the session comes from Clerk, never from the form.
    let userId: string | null = null;
    try {
      userId = await beforeDeadline(ariUserId(), deadlineAt, "auth"); // works on pages the Clerk proxy does not cover (the orb)
    } catch (error) {
      if (error instanceof ActionDeadline) throw error;
      console.warn("[ari] auth_failed"); // Clerk unreachable: treat as signed out (quick summary, no model call)
      userId = null;
    }
    if (!userId) return reply(quickAnswer(input), canAskAri({ signedIn: false, asksToday: 0, limit: ARI_DAILY_LIMIT }));

    // Daily limit per Pacific day, counting every model attempt (ari + backup): 10, or 50 for user ids on the
    // server-side allowlist. The id comes from Clerk's auth(), never from the form.
    limit = ariDailyLimit({ userId, raisedIds: process.env.ARI_RAISED_LIMIT_USER_IDS });

    // Reserve a row first, then count the others, so simultaneous asks can't both slip under the limit.
    let access: AriAccess;
    try {
      const reserved = await beforeDeadline(
        prisma.ariAsk.create({ data: { userId, source: "ari" }, select: { id: true } }),
        deadlineAt,
        "reserve",
      );
      askId = reserved.id;
      const asksToday = await beforeDeadline(
        prisma.ariAsk.count({
          where: {
            userId,
            id: { not: askId },
            source: { in: ["ari", "backup"] },
            createdAt: { gte: startOfPacificDay(new Date()) },
          },
        }),
        deadlineAt,
        "count",
      );
      access = canAskAri({ signedIn: true, asksToday, limit });
    } catch (error) {
      if (error instanceof ActionDeadline) throw error;
      // Fail closed: if the limit can't be checked, no model call; un-charge the reserved row if there is one.
      const id = askId;
      if (id) afterAnswer(() => prisma.ariAsk.update({ where: { id }, data: { source: "quick" } }));
      return reply(backup(input, "limit_check_failed"), "live", limit);
    }

    const id = askId;
    if (access !== "live") {
      afterAnswer(() => prisma.ariAsk.update({ where: { id }, data: { source: "quick" } }));
      return reply(quickAnswer(input), access, limit);
    }

    // Ari gets the smaller of 20 s or the time left; past the deadline, no model call starts.
    const timeLeft = deadlineAt - Date.now();
    if (timeLeft <= 0) throw new ActionDeadline("count");
    const result = await askAri(input, note, createAriClient(), Math.min(ARI_TIMEOUT_MS, timeLeft));
    // The reserved row already counts; only its label changes, so a failed update is harmless.
    afterAnswer(() => prisma.ariAsk.update({ where: { id }, data: { source: result.source } }));
    return reply(result, "live", limit);
  } catch (error) {
    if (!(error instanceof ActionDeadline)) throw error;
    // The reserved ask (if any) still counts: it is relabelled backup, never un-charged.
    const id = askId;
    if (id) afterAnswer(() => prisma.ariAsk.update({ where: { id }, data: { source: "backup" } }));
    return reply(backup(input, `action_deadline:${error.step}`), "live", limit);
  }
}
