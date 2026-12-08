import { describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { SEED_PROGRAMS, SEED_REPORTS } from "@/data/seedData";
import { comparePrograms } from "@/lib/comparePrograms";
import type { ProgramSource } from "../data";
import { createRerouteServer } from "../server";
import { GUIDANCE, SAMPLE_LABEL, compareProgramsResult, type ProgramWithReports } from "../tools";

// B2 polish (Lance, Dec 7): one note for other AIs, in the server instructions, the compare_programs description and every
// compare_programs result (some apps ignore server instructions). Shared by the local and remote servers. No facts change.
const NOW = new Date("2026-11-24T00:00:00Z");
const ROWS: ProgramWithReports[] = SEED_PROGRAMS.map((p) => ({ ...p, reports: SEED_REPORTS.filter((r) => r.programId === p.id && r.status === "approved") }));
const source: ProgramSource = {
  listActive: async () => ROWS,
  getActive: async (id) => ROWS.find((p) => p.id === id) ?? null,
  getActiveMany: async (ids) => ROWS.filter((p) => ids.includes(p.id)),
};
const TRIO = ["prog-cashout-crew", "prog-night-aide", "prog-peer-support"];

async function connect() {
  const [c, s] = InMemoryTransport.createLinkedPair();
  await createRerouteServer(source, () => NOW).connect(s);
  const client = new Client({ name: "t", version: "0" });
  await client.connect(c);
  return client;
}

describe("guidance for other AIs", () => {
  it("is Lance's note, word for word", () => {
    expect(GUIDANCE).toBe(
      "Lay out the trade-offs neutrally. Don't rank, recommend, or pick a program; the person decides. Keep the Sample data label. Don't say a program leads to a job or certification unless the data says so.",
    );
  });

  it("is in the server instructions", async () => {
    expect((await connect()).getInstructions()).toContain(GUIDANCE);
  });

  it("is in the compare_programs description, which still says there is no score", async () => {
    const { tools } = await (await connect()).listTools();
    const compare = tools.find((t) => t.name === "compare_programs")!;
    expect(compare.description).toContain(GUIDANCE);
    expect(compare.description).toContain("There is no score or 'best program'.");
  });

  it("is in every compare_programs result, as a text block after the data: ok, empty and unavailable", async () => {
    const client = await connect();
    const texts = async (ids: string[]) => ((await client.callTool({ name: "compare_programs", arguments: { ids } })).content as { text: string }[]).map((c) => c.text);
    for (const ids of [TRIO, ["prog-cashout-crew"], []]) {
      const [data, note] = await texts(ids);
      expect(JSON.parse(data).label).toBe(SAMPLE_LABEL);
      expect(note).toBe(GUIDANCE);
    }
    const [cc, cs] = InMemoryTransport.createLinkedPair();
    await createRerouteServer({ ...source, getActiveMany: async () => { throw new Error("db down"); } }, () => NOW).connect(cs);
    const failing = new Client({ name: "t", version: "0" });
    await failing.connect(cc);
    const res = await failing.callTool({ name: "compare_programs", arguments: { ids: TRIO } });
    expect(res.isError).toBe(true);
    expect((res.content as { text: string }[]).at(-1)!.text).toBe(GUIDANCE);
  });

  it("the data JSON itself is unchanged (no new fields)", () => {
    expect(Object.keys(compareProgramsResult(TRIO, ROWS, NOW)).sort()).toEqual(["comparison", "extraCount", "kind", "label", "missingCount"]);
  });

  it("doesn't change a fact: the comparison is still exactly the site's", async () => {
    const res = JSON.parse(((await (await connect()).callTool({ name: "compare_programs", arguments: { ids: TRIO } })).content as { text: string }[])[0].text);
    expect(res.comparison).toEqual(JSON.parse(JSON.stringify(comparePrograms(TRIO.map((id) => ROWS.find((p) => p.id === id)!), NOW))));
  });
});
