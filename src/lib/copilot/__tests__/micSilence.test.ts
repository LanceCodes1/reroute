import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Lance, Dec 15: the mic stops itself after about 5 s of silence, so short "uh" pauses don't end listening.
describe("mic silence auto-stop", () => {
  it("is 5000 ms", () => {
    expect(readFileSync("src/components/useCopilotMic.ts", "utf8")).toMatch(/const SILENCE_MS = 5000;/);
  });
});
