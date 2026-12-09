import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

// Flyer Drop live failure (Dec 9): Claude answered 400 "too many parameters with union types (17 … limit: 16)" because
// every field was "string or null". These tests check the exact request the server sends, with the SDK replaced.
const sdk = vi.hoisted(() => {
  const create = vi.fn();
  class APIError extends Error {
    constructor(public status: number, public error: unknown) {
      super("api error");
    }
  }
  class Anthropic {
    static APIError = APIError;
    messages = { create };
  }
  return { create, Anthropic, APIError };
});
vi.mock("@anthropic-ai/sdk", () => ({ default: sdk.Anthropic }));

import { createFlyerClient, DEFAULT_FLYER_MODEL } from "@/lib/flyer/flyerClient";
import { FLYER_ANSWER_SCHEMA } from "@/lib/flyer/flyerFields";
import { FLYER_SYSTEM_PROMPT, FLYER_USER_TEXT } from "@/lib/flyer/flyerPrompt";
import { FlyerCallError } from "@/lib/flyer/readFlyer";

const PHOTO = new Uint8Array(readFileSync("e2e/fixtures/flyers/Bridgeway-flyer-photo.jpg"));

// Union-typed parameters as the API counts them: a property with anyOf / oneOf or a type array.
function unionCount(schema: unknown): number {
  if (typeof schema !== "object" || schema === null) return 0;
  const s = schema as Record<string, unknown>;
  let n = Array.isArray(s.type) || "anyOf" in s || "oneOf" in s ? 1 : 0;
  for (const v of Object.values(s)) n += Array.isArray(v) ? v.reduce((a: number, x) => a + unionCount(x), 0) : unionCount(v);
  return n;
}

afterEach(() => {
  vi.unstubAllEnvs();
  sdk.create.mockReset();
});

describe("the Flyer Drop request", () => {
  it("1. the answer schema has no union types (the API allows at most 16; we use none), and every object is closed", () => {
    expect(unionCount(FLYER_ANSWER_SCHEMA)).toBe(0);
    expect(FLYER_ANSWER_SCHEMA.additionalProperties).toBe(false);
    expect([...FLYER_ANSWER_SCHEMA.required].sort()).toEqual(Object.keys(FLYER_ANSWER_SCHEMA.properties).sort());
  });

  it("2. the exact request: model, system rules, a base64 JPEG image block then the text, structured output, no retries", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    sdk.create.mockResolvedValue({ stop_reason: "end_turn", content: [{ type: "text", text: "{}" }] });
    const signal = new AbortController().signal;
    await createFlyerClient()!.read({ image: PHOTO, mediaType: "image/jpeg", system: FLYER_SYSTEM_PROMPT, text: FLYER_USER_TEXT, signal });
    const [body, options] = sdk.create.mock.calls[0];
    expect(body.model).toBe(DEFAULT_FLYER_MODEL);
    expect(body.system).toBe(FLYER_SYSTEM_PROMPT);
    expect(body.messages).toHaveLength(1);
    const [image, text] = body.messages[0].content;
    expect(image).toEqual({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: Buffer.from(PHOTO).toString("base64") } });
    expect(text).toEqual({ type: "text", text: FLYER_USER_TEXT });
    expect(body.output_config.format).toEqual({ type: "json_schema", schema: FLYER_ANSWER_SCHEMA });
    expect(unionCount(body.output_config.format.schema)).toBe(0);
    expect(options).toEqual({ signal, maxRetries: 0 });
  });

  it("3. a Claude error comes back as its type and status only (for the log), never the message or the request", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    sdk.create.mockRejectedValue(new sdk.APIError(400, { type: "error", error: { type: "invalid_request_error", message: "secret-ish detail" } }));
    const err = await createFlyerClient()!
      .read({ image: PHOTO, mediaType: "image/jpeg", system: "s", text: "t", signal: new AbortController().signal })
      .catch((e) => e);
    expect(err).toBeInstanceOf(FlyerCallError);
    expect([err.type, err.status]).toEqual(["invalid_request_error", 400]);
    expect(String(err.message)).not.toContain("secret-ish");
  });

  it("4. a refusal or a cut-off answer is reported by its stop reason", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    sdk.create.mockResolvedValue({ stop_reason: "refusal", content: [] });
    const err = await createFlyerClient()!
      .read({ image: PHOTO, mediaType: "image/jpeg", system: "s", text: "t", signal: new AbortController().signal })
      .catch((e) => e);
    expect(err).toBeInstanceOf(FlyerCallError);
    expect(err.type).toBe("stop_refusal");
  });
});
