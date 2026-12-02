import { describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { SEED_PROGRAMS, SEED_REPORTS } from "@/data/seedData";
import type { ProgramSource } from "../data";
import { createRerouteServer } from "../server";
import { SAMPLE_LABEL, compareProgramsResult, getProgramResult, listProgramsResult, type ProgramWithReports } from "../tools";

const NOW = new Date("2026-11-24T00:00:00Z");
const ROWS: ProgramWithReports[] = SEED_PROGRAMS.map((p) => ({
  ...p,
  reports: SEED_REPORTS.filter((r) => r.programId === p.id),
}));

// In-memory stand-in for the database, holding the seed rows.
const seedSource: ProgramSource = {
  listActive: async () => ROWS,
  getActive: async (id) => ROWS.find((p) => p.id === id) ?? null,
  getActiveMany: async (ids) => ROWS.filter((p) => ids.includes(p.id)),
};

async function connect() {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await createRerouteServer(seedSource, () => NOW).connect(serverSide);
  const client = new Client({ name: "test", version: "0.0.0" });
  await client.connect(clientSide);
  return client;
}

// Round-trips through JSON, as a real client sees it (Dates become strings).
const asJson = (x: unknown) => JSON.parse(JSON.stringify(x));

async function call(client: Client, name: string, args: Record<string, unknown> = {}) {
  const res = await client.callTool({ name, arguments: args });
  const [first] = res.content as { type: string; text: string }[];
  return JSON.parse(first.text);
}

describe("Reroute MCP server (protocol)", () => {
  it("exposes exactly the three read-only tools", async () => {
    const client = await connect();
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(["compare_programs", "get_program", "list_programs"]);
    for (const t of tools) expect(t.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false });
  });

  it("list_programs returns the same data as the tool function", async () => {
    const client = await connect();
    expect(await call(client, "list_programs")).toEqual(asJson(listProgramsResult(ROWS, NOW)));
  });

  it("get_program returns detail, and not found for unknown ids", async () => {
    const client = await connect();
    const p = ROWS.find((r) => r.id === "prog-studio-crew")!;
    expect(await call(client, "get_program", { id: "prog-studio-crew" })).toEqual(asJson(getProgramResult(p, NOW)));
    expect(await call(client, "get_program", { id: "nope" })).toMatchObject({ found: false, label: SAMPLE_LABEL });
  });

  it("compare_programs returns the same comparison as the site's path", async () => {
    const client = await connect();
    const ids = ["prog-cashout-crew", "prog-gold-coast-solar", "prog-big-rig-academy"];
    expect(await call(client, "compare_programs", { ids })).toEqual(asJson(compareProgramsResult(ids, ROWS, NOW)));
  });

  it("hides database error text behind a fixed message", async () => {
    const failing: ProgramSource = {
      listActive: async () => {
        throw new Error('password authentication failed for user "secret_user" at db.example.internal');
      },
      getActive: async () => null,
      getActiveMany: async () => [],
    };
    const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
    await createRerouteServer(failing, () => NOW).connect(serverSide);
    const client = new Client({ name: "test", version: "0.0.0" });
    await client.connect(clientSide);
    const res = await client.callTool({ name: "list_programs", arguments: {} });
    expect(res.isError).toBe(true);
    expect(JSON.stringify(res)).not.toMatch(/secret_user|example\.internal|password/);
    expect(JSON.stringify(res)).toContain(SAMPLE_LABEL);
  });
});
