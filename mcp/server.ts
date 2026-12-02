import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { ProgramSource } from "./data";
import { compareIdsToLoad, compareProgramsResult, getProgramResult, listProgramsResult } from "./tools";

// Every tool is read-only: no writes, no auth, nothing outside this source.
const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const;

// The tool output is the computed data as JSON; the client's model owns the words.
function json(data: object) {
  return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] };
}

export function createRerouteServer(source: ProgramSource, now: () => Date = () => new Date()): McpServer {
  const server = new McpServer({ name: "reroute", version: "0.1.0" });

  server.registerTool(
    "list_programs",
    {
      title: "List programs",
      description:
        "List active paid learn-and-earn programs (Sample data, not real opportunities). Pay is in its original unit. Outcome is 'X of Y reported a job within 90 days', hidden below 3 known answers.",
      annotations: READ_ONLY,
    },
    async () => json(listProgramsResult(await source.listActive(), now())),
  );

  server.registerTool(
    "get_program",
    {
      title: "Get program",
      description: "Details for one active program by id: pay, conditions, outcome evidence with verification counts.",
      inputSchema: { id: z.string().min(1).describe("Program id, e.g. prog-cashout-crew") },
      annotations: READ_ONLY,
    },
    async ({ id }) => json(getProgramResult(await source.getActive(id.trim()), now())),
  );

  server.registerTool(
    "compare_programs",
    {
      title: "Compare programs",
      description:
        "Put 2–3 active programs side by side. Pay is always the first row. There is no score or 'best program'.",
      inputSchema: { ids: z.array(z.string()).describe("2 or 3 program ids, in the order to show them") },
      annotations: READ_ONLY,
    },
    async ({ ids }) => {
      const toLoad = compareIdsToLoad(ids);
      const rows = toLoad.length > 0 ? await source.getActiveMany(toLoad) : [];
      return json(compareProgramsResult(ids, rows, now()));
    },
  );

  return server;
}
