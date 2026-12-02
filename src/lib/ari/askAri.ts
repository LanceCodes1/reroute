import type { Comparison } from "@/lib/comparePrograms";
import { checkAriAnswer, type AriAnswer } from "@/lib/ari/checkAriAnswer";
import { fallbackAnswer } from "@/lib/ari/fallbackAnswer";
import { toAriInput } from "@/lib/ari/ariInput";
import { ARI_SYSTEM_PROMPT, buildUserMessage, cleanNote } from "@/lib/ari/prompt";

export const ARI_TIMEOUT_MS = 10_000;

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
export function backup(comparison: Comparison, reason: string): AriResult {
  console.warn(`[ari] backup answer: ${reason}`);
  return { source: "backup", answer: fallbackAnswer(comparison) };
}

// Template answer for signed-out or over-limit asks; Ari is never called.
export function quickAnswer(comparison: Comparison): AriResult {
  return { source: "quick", answer: fallbackAnswer(comparison, "quick") };
}

// Ari's words, the server's facts: any failure or unchecked answer becomes the template backup.
export async function askAri(comparison: Comparison, note: string, client: AriClient | null): Promise<AriResult> {
  if (!client) return backup(comparison, "no_client");

  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new AriTimeout());
    }, ARI_TIMEOUT_MS);
  });

  let raw: string;
  try {
    const request = client.complete({
      system: ARI_SYSTEM_PROMPT,
      user: buildUserMessage(toAriInput(comparison), cleanNote(note)),
      signal: controller.signal,
    });
    raw = await Promise.race([request, timeout]);
  } catch (error) {
    return backup(comparison, error instanceof AriTimeout ? "timeout" : `error:${(error as Error)?.name ?? "unknown"}`);
  } finally {
    clearTimeout(timer);
  }

  const check = checkAriAnswer(raw, comparison);
  return check.ok ? { source: "ari", answer: check.answer } : backup(comparison, check.reason);
}
