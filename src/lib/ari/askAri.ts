import { checkAriAnswer, misplacedDetail, otherProblem, safeLongDraft, sentenceOverrun, shapeProblem, type AriAnswer } from "@/lib/ari/checkAriAnswer";
import { correctionNote } from "@/lib/ari/correctionNote";
import { fallbackAnswer } from "@/lib/ari/fallbackAnswer";
import type { AriInput } from "@/lib/ari/ariInput";
import { ARI_SYSTEM_PROMPT, buildUserMessage, cleanNote } from "@/lib/ari/prompt";
import { withServerLines } from "@/lib/ari/serverLines";

// One budget for both tries (U31: 20 s, Lance OK); a retry starts only with at least 7 s left.
export const ARI_TIMEOUT_MS = 20_000;
export const ARI_RETRY_MIN_MS = 7_000;

export interface AriRequest {
  system: string;
  user: string;
  signal: AbortSignal;
}

// The model client is injected so tests can use a stand-in.
export interface AriClient {
  complete(req: AriRequest): Promise<string>;
}

export interface AriResult {
  source: "ari" | "backup" | "quick";
  answer: AriAnswer;
}

class AriTimeout extends Error {
  name = "AriTimeout";
}

// Logs only a reason code, never the note or an error message (which could echo it).
export function backup(input: AriInput, reason: string): AriResult {
  console.warn(`[ari] backup answer: ${reason}`);
  return { source: "backup", answer: fallbackAnswer(input) };
}

// Template answer for signed-out or over-limit asks; Ari is never called.
export function quickAnswer(input: AriInput): AriResult {
  return { source: "quick", answer: fallbackAnswer(input, "quick") };
}

// Why a check failed, with the field and counts for a too-long answer (never the text). Dec 9: a too-long answer also
// names any other check it fails ("; also misplaced_amount"), so "too_many_sentences" never hides a second problem.
function rejectDetail(reason: string, raw: string, input: AriInput): string {
  if (reason === "too_many_sentences") {
    const other = otherProblem(raw, input);
    const parts = [sentenceOverrun(raw), other ? `also ${other}` : null].filter(Boolean);
    return parts.length ? `${reason} (${parts.join("; ")})` : reason;
  }
  // Dec 9 (Lance): misplaced_amount names its field and kind ("tradeoff: amount", "paths[0].longView: timing").
  const detail = reason === "bad_shape" ? shapeProblem(raw) : reason === "misplaced_amount" ? misplacedDetail(raw, input) : null;
  return detail ? `${reason} (${detail})` : reason;
}

// Ari's words, the server's facts: an answer the check rejects gets one retry with a short correction note
// (U31); anything else, or a second rejection, becomes the template backup. Both tries share one time budget:
// 20 s, or less when the action has less time left (U31c).
export async function askAri(
  input: AriInput,
  note: string,
  client: AriClient | null,
  budgetMs: number = ARI_TIMEOUT_MS,
): Promise<AriResult> {
  if (!client) return backup(input, "no_client");

  const controller = new AbortController();
  const deadline = Date.now() + budgetMs;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new AriTimeout());
    }, budgetMs);
  });
  const situation = cleanNote(note);
  // Ari writes summary, longView, tradeoff and questions; code fills stops and effort before the check (U33).
  const ask = (correction?: string) =>
    Promise.race([
      client.complete({ system: ARI_SYSTEM_PROMPT, user: buildUserMessage(input, situation, correction), signal: controller.signal }),
      timeout,
    ]).then((raw) => withServerLines(raw, input));
  const failure = (error: unknown) => (error instanceof AriTimeout ? "timeout" : `error:${(error as Error)?.name ?? "unknown"}`);

  try {
    let raw: string;
    try {
      raw = await ask();
    } catch (error) {
      return backup(input, failure(error));
    }
    const first = checkAriAnswer(raw, input);
    if (first.ok) return { source: "ari", answer: first.answer };
    const firstReason = rejectDetail(first.reason, raw, input);
    // PR #58: only too long (≤2 over in any field) and clean on every other check; shown if the retry fails.
    const kept = safeLongDraft(raw, input);
    const keep = (why: string): AriResult => {
      console.warn(`[ari] retry: ${firstReason} → kept_long_draft: ${why}`);
      return { source: "ari", answer: kept! };
    };
    if (deadline - Date.now() < ARI_RETRY_MIN_MS) {
      if (kept) {
        console.warn(`[ari] kept_long_draft: ${firstReason}; no time to retry`);
        return { source: "ari", answer: kept };
      }
      return backup(input, `${firstReason}; no time to retry`);
    }

    let retryRaw: string;
    try {
      retryRaw = await ask(correctionNote(first.reason, raw, input));
    } catch (error) {
      if (kept) return keep(failure(error));
      console.warn(`[ari] retry: ${firstReason} → backup: ${failure(error)}`);
      return backup(input, failure(error));
    }
    const second = checkAriAnswer(retryRaw, input);
    if (second.ok) {
      console.warn(`[ari] retry: ${firstReason} → ok`);
      return { source: "ari", answer: second.answer };
    }
    const secondReason = rejectDetail(second.reason, retryRaw, input);
    if (kept) return keep(secondReason);
    // Dec 9: the Dec 7 rule keeps a draft whose only problem is length (at most 2 over); the retry can be that draft
    // too. Same slack, every other check in full. A kept first draft still wins (above).
    const keptRetry = safeLongDraft(retryRaw, input);
    if (keptRetry) {
      console.warn(`[ari] retry: ${firstReason} → kept_long_draft: retry ${secondReason}`);
      return { source: "ari", answer: keptRetry };
    }
    console.warn(`[ari] retry: ${firstReason} → backup: ${secondReason}`);
    return backup(input, secondReason);
  } finally {
    clearTimeout(timer);
  }
}
