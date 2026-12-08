// U33: each program's requirements, format, what you do and rules go to Ari as facts (read-only), with plain labels.
import { describe, expect, it } from "vitest";
import { SEED_PROGRAMS } from "@/data/seedData";
import { allowedNumbers, toAriInput } from "@/lib/ari/ariInput";
import { checkAriAnswer } from "@/lib/ari/checkAriAnswer";
import { fallbackAnswer } from "@/lib/ari/fallbackAnswer";
import { buildUserMessage } from "@/lib/ari/prompt";
import { ARI_SYSTEM_PROMPT } from "@/lib/ari/prompt";
import { NOT_LISTED_DETAIL, REQUIREMENT_LABELS, toProgramDetails, type ProgramDetails } from "@/lib/ari/programDetails";
import { DEMO_IDS, seedComparison, seedProjection } from "./ariFixtures";

const seed = (id: string) => SEED_PROGRAMS.find((p) => p.id === id)!;
const demoDetails = (): Record<string, ProgramDetails> =>
  Object.fromEntries(DEMO_IDS.map((id) => [id, toProgramDetails(seed(id))]));
const demoInput = () => toAriInput(seedComparison(DEMO_IDS), seedProjection(DEMO_IDS), null, demoDetails());

describe("toProgramDetails", () => {
  it("night aide: plain labels for tags and format, bullets and rules as written", () => {
    expect(toProgramDetails(seed("prog-night-aide"))).toEqual({
      requirements: ["Nights and weekends", "Background check", "TB test"],
      format: "In person",
      whatYouDo: ["Overnight check-ins with residents", "Keep the house calm and safe", "Shift notes for the day staff"],
      rules: "5 overnight shifts a week, 10 p.m. to 6 a.m.",
    });
  });
  it("empty or blank fields become empty / null (never guessed)", () => {
    const d = toProgramDetails({ requirementTags: [], format: null, whatYouDo: ["  ", ""], rules: "   " });
    expect(d).toEqual({ requirements: [], format: null, whatYouDo: [], rules: null });
  });
  it("every requirement label is plain words with no digits (so a label can't add a number Ari isn't allowed to write)", () => {
    for (const label of Object.values(REQUIREMENT_LABELS)) expect(label).not.toMatch(/\d/);
  });
});

describe("Ari's input carries the details", () => {
  it("toAriInput attaches each program's details; without them, details is null", () => {
    expect(demoInput().programs[1].details?.rules).toBe("5 overnight shifts a week, 10 p.m. to 6 a.m.");
    expect(toAriInput(seedComparison(DEMO_IDS)).programs[0].details).toBeNull();
  });
  it("the message gives Ari requirements, format, whatYouDo and rules; an empty one says 'not listed'", () => {
    const input = demoInput();
    input.programs[0].details = { requirements: [], format: null, whatYouDo: [], rules: null };
    const msg = JSON.parse(buildUserMessage(input, null));
    expect(msg.comparison.programs[0]).toMatchObject({
      requirements: NOT_LISTED_DETAIL,
      format: NOT_LISTED_DETAIL,
      whatYouDo: NOT_LISTED_DETAIL,
      rules: NOT_LISTED_DETAIL,
    });
    expect(msg.comparison.programs[1]).toMatchObject({
      requirements: ["Nights and weekends", "Background check", "TB test"],
      format: "In person",
      rules: "5 overnight shifts a week, 10 p.m. to 6 a.m.",
    });
  });
  it("no details given at all: every detail says 'not listed'", () => {
    const msg = JSON.parse(buildUserMessage(toAriInput(seedComparison(DEMO_IDS)), null));
    expect(msg.comparison.programs[2]).toMatchObject({ requirements: NOT_LISTED_DETAIL, rules: NOT_LISTED_DETAIL });
  });
  it("the prompt tells Ari to connect details to the person, keep their numbers out, and treat 'not listed' as unknown", () => {
    expect(ARI_SYSTEM_PROMPT).toMatch(/"requirements", "format", "whatYouDo" and "rules"/);
    expect(ARI_SYSTEM_PROMPT).toMatch(/never copy a number from them/);
    expect(ARI_SYSTEM_PROMPT).toMatch(/"not listed" means unknown/);
  });
});

describe("fact checks stay just as strict with details in the input", () => {
  it("allowed numbers are the same with or without details", () => {
    const without = toAriInput(seedComparison(DEMO_IDS), seedProjection(DEMO_IDS));
    expect([...allowedNumbers(demoInput())].sort()).toEqual([...allowedNumbers(without)].sort());
  });
  it("a number that appears only in the rules ('10 pm') is still rejected", () => {
    const input = demoInput();
    const a = fallbackAnswer(input);
    expect(checkAriAnswer(JSON.stringify(a), input).ok).toBe(true);
    a.tradeoff = "Overnight Resident Aide shifts run 10 pm to 6 am.";
    expect(checkAriAnswer(JSON.stringify(a), input).ok).toBe(false);
  });
  it("the details' words, with no numbers, pass", () => {
    const input = demoInput();
    const a = fallbackAnswer(input);
    a.tradeoff = "Overnight Resident Aide is overnight shifts and needs nights and weekends.";
    expect(checkAriAnswer(JSON.stringify(a), input).ok).toBe(true);
  });
});
