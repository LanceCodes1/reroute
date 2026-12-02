"use server";

import { askAri, type AriResult } from "@/lib/ari/askAri";
import { createAriClient } from "@/lib/ari/anthropicClient";
import { loadComparison } from "@/lib/loadComparison";

export type AskAriState = null | { ok: true; result: AriResult } | { ok: false; message: string };

const LOAD_FAILED = "Ari couldn't load this comparison. Refresh the page and try again.";

// The server rebuilds the comparison from the ids; numbers from the browser are never trusted.
export async function askAriAction(_prev: AskAriState, formData: FormData): Promise<AskAriState> {
  const ids = String(formData.get("ids") ?? "");
  const note = String(formData.get("note") ?? ""); // passed to askAri only; never stored or logged

  try {
    const loaded = await loadComparison(ids);
    if (loaded.kind !== "ok") return { ok: false, message: LOAD_FAILED };
    return { ok: true, result: await askAri(loaded.comparison, note, createAriClient()) };
  } catch {
    return { ok: false, message: LOAD_FAILED };
  }
}
