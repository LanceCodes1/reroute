import { describe, expect, it } from "vitest";
import { matchPrograms } from "../matchPrograms";

const programs = [
  { id: "prog-cashout-crew", name: "CashOut Crew" },
  { id: "prog-night-aide", name: "Overnight Resident Aide" },
  { id: "prog-peer-support", name: "Peer Support Specialist Scholarship" },
  { id: "prog-big-rig", name: "Big Rig Academy" },
  { id: "prog-big-top", name: "Big Top Studio" },
];

// Names the model gives are matched on the server against ACTIVE programs only; ids come only from this list.
describe("matchPrograms", () => {
  it("matches exact names ignoring case and punctuation, in the order given", () => {
    expect(matchPrograms(["cashout crew", "Overnight Resident Aide!"], programs)).toEqual({ ids: ["prog-cashout-crew", "prog-night-aide"], unknown: [] });
  });
  it("matches a short unique name (every word inside a program word)", () => {
    expect(matchPrograms(["night aide", "peer support"], programs).ids).toEqual(["prog-night-aide", "prog-peer-support"]);
  });
  it("an ambiguous short name is unknown, never a guess", () => {
    expect(matchPrograms(["big"], programs)).toEqual({ ids: [], unknown: ["big"] });
  });
  it("a retired or missing program is unknown", () => {
    expect(matchPrograms(["CashOut Crew", "Retired Thing"], programs)).toEqual({ ids: ["prog-cashout-crew"], unknown: ["Retired Thing"] });
  });
  it("accepts an active program's own id", () => {
    expect(matchPrograms(["prog-big-rig"], programs).ids).toEqual(["prog-big-rig"]);
  });
  it("keeps at most 3, no repeats", () => {
    const all = matchPrograms(["cashout crew", "CashOut Crew", "night aide", "peer support", "big rig"], programs);
    expect(all.ids).toEqual(["prog-cashout-crew", "prog-night-aide", "prog-peer-support"]);
  });
  it("garbage input matches nothing", () => {
    expect(matchPrograms("CashOut Crew", programs)).toEqual({ ids: [], unknown: [] });
    expect(matchPrograms([42, null, {}, "", "  "], programs)).toEqual({ ids: [], unknown: [] });
    expect(matchPrograms(["<script>alert(1)</script>"], programs).ids).toEqual([]);
  });
});
