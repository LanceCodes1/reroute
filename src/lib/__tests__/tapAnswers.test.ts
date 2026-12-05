import { describe, it, expect } from "vitest";
import { TAP_QUESTIONS, answerNumbers, answerPhrases, parseTapAnswers } from "@/lib/ari/tapAnswers";

const form = (entries: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) f.set(k, v);
  return f;
};

describe("TAP_QUESTIONS", () => {
  it("1. has Lance's three questions and options, worded exactly", () => {
    expect(TAP_QUESTIONS.map((q) => [q.key, q.question, q.options.map((o) => o.label)])).toEqual([
      ["money", "Do you need money coming in this month?", ["Yes, this month", "It can wait a bit", "Not sure"]],
      ["zeroPay", "Could you go a few months earning $0 while you train?", ["Yes", "Only a short while", "No", "Not sure"]],
      ["hours", "How many hours a week can you work?", ["Under 20", "About 20 to 30", "30 or more", "Not sure"]],
    ]);
  });
});

describe("parseTapAnswers", () => {
  it("2. reads the chosen values", () => {
    expect(parseTapAnswers(form({ money: "this_month", zeroPay: "no", hours: "20_30" }))).toEqual({
      money: "this_month",
      zeroPay: "no",
      hours: "20_30",
    });
  });
  it("3. anything missing or unknown is 'not_sure' (the browser can't send new values)", () => {
    expect(parseTapAnswers(form({ money: "lots", hours: "99" }))).toEqual({
      money: "not_sure",
      zeroPay: "not_sure",
      hours: "not_sure",
    });
  });
});

describe("answerPhrases", () => {
  it("4. turns values into plain phrases for Ari; 'not sure' stays 'not sure'", () => {
    expect(answerPhrases({ money: "this_month", zeroPay: "short", hours: "30_plus" })).toEqual({
      money: "needs money coming in this month",
      zeroPay: "could go only a short while without pay",
      hours: "can work 30 or more hours a week",
    });
    expect(answerPhrases({ money: "not_sure", zeroPay: "not_sure", hours: "not_sure" })).toEqual({
      money: "not sure",
      zeroPay: "not sure",
      hours: "not sure",
    });
  });
  it("5. phrases carry no dollar amounts, so they can't smuggle $0 past the guard", () => {
    for (const money of ["this_month", "can_wait", "not_sure"] as const)
      for (const zeroPay of ["yes", "short", "no", "not_sure"] as const) {
        const p = answerPhrases({ money, zeroPay, hours: "not_sure" });
        expect(`${p.money} ${p.zeroPay}`).not.toMatch(/\$|\d/);
      }
  });
});

describe("answerNumbers", () => {
  it("6. only the hours range the person picked", () => {
    expect(answerNumbers({ money: "this_month", zeroPay: "no", hours: "under_20" })).toEqual([20]);
    expect(answerNumbers({ money: "this_month", zeroPay: "no", hours: "20_30" })).toEqual([20, 30]);
    expect(answerNumbers({ money: "this_month", zeroPay: "no", hours: "30_plus" })).toEqual([30]);
    expect(answerNumbers({ money: "this_month", zeroPay: "no", hours: "not_sure" })).toEqual([]);
  });
});
