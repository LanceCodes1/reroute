import Anthropic from "@anthropic-ai/sdk";
import { COPILOT_TOOLS } from "./prompt";
import type { CopilotClient } from "./runCopilot";

export const DEFAULT_COPILOT_MODEL = "claude-haiku-5-5";
const MAX_TOKENS = 300;

// No key → no client, so the route answers with its fixed line. The key is only checked, never printed.
export function createCopilotClient(): CopilotClient | null {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  const anthropic = new Anthropic();
  const model = process.env.COPILOT_MODEL?.trim() || DEFAULT_COPILOT_MODEL;
  return {
    async choose({ system, messages, signal }) {
      const response = await anthropic.messages.create(
        {
          model,
          max_tokens: MAX_TOKENS,
          system,
          messages,
          tools: COPILOT_TOOLS as unknown as Anthropic.Tool[],
          tool_choice: { type: "any", disable_parallel_tool_use: true }, // exactly one action, always
        },
        { signal, maxRetries: 0 }, // runCopilot owns the time limit
      );
      const use = response.content.find((b) => b.type === "tool_use");
      return use && use.type === "tool_use" ? { name: use.name, input: use.input } : null;
    },
  };
}
