import { checkAriAnswer, sentenceOverrun, type AriAnswer } from "@/lib/ari/checkAriAnswer";
import { fallbackAnswer } from "@/lib/ari/fallbackAnswer";
import type { AriInput } from "@/lib/ari/ariInput";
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
export function backup(input: AriInput, reason: string): AriResult {
  console.warn(`[ari] backup answer: ${reason}`);
  return { source: "backup", answer: fallbackAnswer(input) };
}

// Template answer for signed-out or over-limit asks; Ari is never called.
export function quickAnswer(input: AriInput): AriResult {
  return { source: "quick", answer: fallbackAnswer(input, "quick") };
}

// Ari's words, the server's facts: any failure or unchecked answer becomes the template backup.
export async function askAri(input: AriInput, note: string, client: AriClient | null): Promise<AriResult> {
  if (!client) return backup(input, "no_client");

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
      user: buildUserMessage(input, cleanNote(note)),
      signal: controller.signal,
    });
    raw = await Promise.race([request, timeout]);
  } catch (error) {
    return backup(input, error instanceof AriTimeout ? "timeout" : `error:${(error as Error)?.name ?? "unknown"}`);
  } finally {
    clearTimeout(timer);
  }

  const check = checkAriAnswer(raw, input);
  if (check.ok) return { source: "ari", answer: check.answer };
  // Too long: log which field and the counts (never the text), so we can see what runs over.
  const overrun = check.reason === "too_many_sentences" ? sentenceOverrun(raw) : null;
  return backup(input, overrun ? `${check.reason} (${overrun})` : check.reason);
}
