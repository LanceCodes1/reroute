import { describe, it, expect } from "vitest";
import { SEED_PROGRAMS, SEED_REPORTS, type SeedProgram } from "@/data/seedData";
import { toProgramCard, type ProgramCardInput } from "@/lib/toProgramCard";

const NOW = new Date("2026-12-18T00:00:00Z");

function program(id: string): SeedProgram {
  const found = SEED_PROGRAMS.find((p) => p.id === id);
  if (!found) throw new Error(`missing seed program ${id}`);
  return found;
}

function reportsFor(id: string) {
  return SEED_REPORTS.filter((r) => r.programId === id);
}

describe("toProgramCard: seed programs", () => {
  it("1. Gold Coast Solar: $25/hr, shown 8 of 10", () => {
    const card = toProgramCard(program("prog-gold-coast-solar"), reportsFor("prog-gold-coast-solar"), NOW);
    expect(card).toEqual({
      id: "prog-gold-coast-solar",
      name: "Gold Coast Solar Fellowship",
      orgName: "Harborview Workforce Alliance",
      area: "Long Beach",
      payText: "$25/hr",
      outcome: { kind: "shown", jobCount: 8, knownCount: 10 },
    });
  });

  it("2. CashOut Crew: range with conditions, shown 2 of 11", () => {
    const card = toProgramCard(program("prog-cashout-crew"), reportsFor("prog-cashout-crew"), NOW);
    expect(card.payText).toBe("$22–$28/hr (conditions apply)");
    expect(card.outcome).toEqual({ kind: "shown", jobCount: 2, knownCount: 11 });
  });

  it("3. Big Rig Academy: non-cash pay, shown 6 of 7", () => {
    const card = toProgramCard(program("prog-big-rig-academy"), reportsFor("prog-big-rig-academy"), NOW);
    expect(card.payText).toBe("No cash — Class A CDL training ($6,000 value), DOT physical");
    expect(card.outcome).toEqual({ kind: "shown", jobCount: 6, knownCount: 7 });
  });

  it("4. Next Level Tech: per-month pay with extra, hidden below 3", () => {
    const card = toProgramCard(program("prog-next-level-tech"), reportsFor("prog-next-level-tech"), NOW);
    expect(card.payText).toBe("$2,500/month + laptop");
    expect(card.outcome).toEqual({ kind: "hidden" });
  });

  it("5. Chair Ready Barber: not specified, pending and rejected ignored, shown 4 of 6", () => {
    const card = toProgramCard(program("prog-chair-ready"), reportsFor("prog-chair-ready"), NOW);
    expect(card.payText).toBe("Not specified");
    expect(card.outcome).toEqual({ kind: "shown", jobCount: 4, knownCount: 6 });
  });
});

describe("toProgramCard: edge cases", () => {
  // Every pay field except type and amount is null, the way the database returns them.
  const base = program("prog-gold-coast-solar");
  const nullPay: ProgramCardInput = {
    ...base,
    payType: "hourly",
    payAmountCents: 2000,
    payMaxAmountCents: null,
    payPeriod: null,
    payMilestones: null,
    payItems: [],
    payExtras: [],
    conditionsStatus: "unknown",
  };

  it("6. null pay fields: $20/hr, no throw, no range", () => {
    let card: ReturnType<typeof toProgramCard> | undefined;
    expect(() => {
      card = toProgramCard(nullPay, [], NOW);
    }).not.toThrow();
    expect(card?.payText).toBe("$20/hr");
    expect(card?.payText).not.toContain("–");
  });

  it("7. invalid exitDate: outcome error, payText still present, no throw", () => {
    const bad = { ...reportsFor("prog-gold-coast-solar")[0], exitDate: new Date("not a date") };
    let card: ReturnType<typeof toProgramCard> | undefined;
    expect(() => {
      card = toProgramCard(base, [bad], NOW);
    }).not.toThrow();
    expect(card?.outcome).toEqual({ kind: "error" });
    expect(card?.payText).toBe("$25/hr");
  });

  it("8. missing or blank area: Not listed", () => {
    expect(toProgramCard({ ...base, area: null }, [], NOW).area).toBe("Not listed");
    expect(toProgramCard({ ...base, area: "  " }, [], NOW).area).toBe("Not listed");
  });

  it("9. output has exactly the six card keys", () => {
    const card = toProgramCard(base, reportsFor("prog-gold-coast-solar"), NOW);
    expect(Object.keys(card).sort()).toEqual(
      ["area", "id", "name", "orgName", "outcome", "payText"].sort(),
    );
  });
});
