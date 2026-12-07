import Anthropic from "@anthropic-ai/sdk";
import type { AriClient } from "@/lib/ari/askAri";
import { ARI_ANSWER_SCHEMA } from "@/lib/ari/prompt";

export const DEFAULT_ARI_MODEL = "claude-sonnet-5-5";
const MAX_TOKENS = 1000;

// No key → no client, so askAri goes straight to the backup. The key is only checked, never printed.
export function createAriClient(): AriClient | null {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  const anthropic = new Anthropic();
  const model = process.env.ARI_MODEL?.trim() || DEFAULT_ARI_MODEL;

  return {
    async complete({ system, user, signal }) {
      const response = await anthropic.messages.create(
        {
          model,
          max_tokens: MAX_TOKENS,
          system,
          messages: [{ role: "user", content: user }],
          output_config: { effort: "low", format: { type: "json_schema", schema: ARI_ANSWER_SCHEMA } },
        },
        // askAri owns the 20 s budget shared by both tries; no SDK retries so a slow model can't stretch it.
        { signal, maxRetries: 0 },
      );
      // Anything but a finished answer (max_tokens, refusal) goes to the backup.
      if (response.stop_reason !== "end_turn") throw new Error(`stop_reason ${response.stop_reason}`);
      const text = response.content.find((block) => block.type === "text");
      if (!text || text.type !== "text") throw new Error("no text block");
      return text.text;
    },
  };
}
