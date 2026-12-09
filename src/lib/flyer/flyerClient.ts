import Anthropic from "@anthropic-ai/sdk";
import type { FlyerClient } from "@/lib/flyer/readFlyer";
import { FLYER_ANSWER_SCHEMA } from "@/lib/flyer/flyerFields";

export const DEFAULT_FLYER_MODEL = "claude-sonnet-5-5";
const MAX_TOKENS = 1500;

// Same key handling as Ari: no key → no client (the route says it isn't available). The key is only checked, never
// printed. The image goes to Claude as base64 in memory; it is never stored or logged.
export function createFlyerClient(): FlyerClient | null {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  const anthropic = new Anthropic();
  const model = process.env.FLYER_MODEL?.trim() || DEFAULT_FLYER_MODEL;

  return {
    async read({ image, mediaType, system, text, signal }) {
      const response = await anthropic.messages.create(
        {
          model,
          max_tokens: MAX_TOKENS,
          system,
          messages: [
            {
              role: "user",
              content: [
                { type: "image", source: { type: "base64", media_type: mediaType, data: Buffer.from(image).toString("base64") } },
                { type: "text", text },
              ],
            },
          ],
          output_config: { effort: "low", format: { type: "json_schema", schema: FLYER_ANSWER_SCHEMA } },
        },
        // readFlyer owns the 25 s budget; no SDK retries so a slow model can't stretch it.
        { signal, maxRetries: 0 },
      );
      if (response.stop_reason !== "end_turn") throw new Error(`stop_${response.stop_reason}`);
      const block = response.content.find((b) => b.type === "text");
      if (!block || block.type !== "text") throw new Error("no_text");
      return block.text;
    },
  };
}
