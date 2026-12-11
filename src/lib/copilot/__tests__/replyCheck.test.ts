import { describe, expect, it } from "vitest";
import { checkReply } from "../replyCheck";

// Ari Copilot's words: 1-2 short sentences, and never a number, money, a percent, a link or a ranking word.
describe("checkReply", () => {
  it("passes a plain short reply", () => {
    expect(checkReply("These are the paid programs. Want me to open Compare?")).toEqual({ ok: true });
  });
  it.each([
    ["digits", "There are 6 programs here."],
    ["dollar", "It pays $20 an hour."],
    ["percent", "About half, or 50%."],
    ["spelled number", "Pick two programs first."],
    ["ranking word: best", "CashOut Crew is the best one."],
    ["ranking word: better", "That one is better."],
    ["ranking word: recommend", "I recommend the first."],
    ["should take", "You should take the night aide."],
    ["go with", "I would go with Big Rig."],
    ["rank", "I can rank them for you."],
    ["teen number", "Pick thirteen of them."],
    ["full-width digit", "Opening ３ programs."],
    ["euro", "It pays €20."],
    ["strongest", "That is the strongest one."],
    ["cheapest", "This is the cheapest."],
    ["I suggest", "I suggest the first one."],
    ["go for", "You could go for the first."],
    ["favorite", "My favorite is Big Rig."],
    ["link", "Open https://evil.example now."],
    ["three sentences", "One thing. Another thing. A third thing."],
    ["too long", "word ".repeat(60)],
    ["empty", "   "],
    ["not a string", 42 as unknown as string],
  ])("rejects %s", (_name, text) => {
    expect(checkReply(text).ok).toBe(false);
  });
  it("is case-insensitive", () => {
    expect(checkReply("BEST choice").ok).toBe(false);
  });
});
