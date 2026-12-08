// U34: a reply cut off (max_tokens) or refused is logged by its stop reason, not a bare "error:Error".
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ response: null as unknown }));
vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    messages = { create: async () => h.response };
  },
}));

import { createAriClient } from "@/lib/ari/anthropicClient";
import { askAri } from "@/lib/ari/askAri";
import { toAriInput } from "@/lib/ari/ariInput";
import { DEMO_IDS, seedComparison } from "./ariFixtures";

const demo = toAriInput(seedComparison(DEMO_IDS));

describe("anthropicClient: stop reasons get their own codes", () => {
  afterEach(() => vi.unstubAllEnvs());
  it.each([
    ["max_tokens", "error:stop_max_tokens"],
    ["refusal", "error:stop_refusal"],
  ])("%s", async (stop, code) => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    h.response = { stop_reason: stop, content: [{ type: "text", text: '{"summary": "Zebra' }] };
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const r = await askAri(demo, "", createAriClient());
    expect(r.source).toBe("backup");
    expect(warn).toHaveBeenCalledWith(`[ari] backup answer: ${code}`);
    warn.mockRestore();
  });
  it("no text block", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    h.response = { stop_reason: "end_turn", content: [] };
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await askAri(demo, "", createAriClient());
    expect(warn).toHaveBeenCalledWith("[ari] backup answer: error:no_text");
    warn.mockRestore();
  });
});
