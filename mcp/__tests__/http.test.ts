import { describe, expect, it, vi } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { SEED_PROGRAMS, SEED_REPORTS } from "@/data/seedData";
import { comparePrograms } from "@/lib/comparePrograms";
import { toProgramCard } from "@/lib/toProgramCard";
import type { ProgramSource } from "../data";
import { APPROVED_REPORTS } from "../queries";
import { createMcpHandler, MAX_BODY_BYTES, callerKey } from "../http";
import { createRateLimiter } from "../rateLimit";
import { SAMPLE_LABEL, type ProgramWithReports } from "../tools";

// B2: the remote MCP endpoint (POST /api/mcp), driven through the MCP SDK's own HTTP client, with no network and no database.
const NOW = new Date("2026-11-24T00:00:00Z");
const approvedOnly = (id: string) => SEED_REPORTS.filter((r) => r.programId === id && r.status === "approved");
const ROWS: ProgramWithReports[] = SEED_PROGRAMS.map((p) => ({ ...p, reports: approvedOnly(p.id) }));
const seedSource: ProgramSource = {
  listActive: async () => ROWS,
  getActive: async (id) => ROWS.find((p) => p.id === id) ?? null,
  getActiveMany: async (ids) => ROWS.filter((p) => ids.includes(p.id)),
};
const URL_ = "https://reroutenav.com/api/mcp";
const DEMO_TRIO = ["prog-cashout-crew", "prog-night-aide", "prog-peer-support"];

function handler(overrides: Partial<Parameters<typeof createMcpHandler>[0]> = {}) {
  return createMcpHandler({
    source: seedSource,
    now: () => NOW,
    limiter: createRateLimiter({ perCaller: 120, total: 600 }),
    disabled: () => false,
    clock: () => 0,
    ...overrides,
  });
}

async function connect(h = handler(), headers: Record<string, string> = { "x-forwarded-for": "203.0.113.7" }) {
  const transport = new StreamableHTTPClientTransport(new URL(URL_), {
    fetch: async (input, init) => h(new Request(input, { ...init, headers: { ...Object.fromEntries(new Headers(init?.headers)), ...headers } })),
  });
  const client = new Client({ name: "test", version: "0.0.0" });
  await client.connect(transport);
  return client;
}

async function call(client: Client, name: string, args: Record<string, unknown> = {}) {
  const res = await client.callTool({ name, arguments: args });
  return JSON.parse((res.content as { text: string }[])[0].text);
}

const post = (body: BodyInit, headers: Record<string, string> = {}) =>
  new Request(URL_, {
    method: "POST",
    body,
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", ...headers },
  });
const RPC = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} });

describe("remote MCP over Streamable HTTP (stateless)", () => {
  it("connects with the SDK's own client and lists exactly the three read-only tools", async () => {
    const client = await connect();
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(["compare_programs", "get_program", "list_programs"]);
    for (const t of tools) expect(t.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false, idempotentHint: true });
  });

  it("every answer carries the Sample data label", async () => {
    const client = await connect();
    expect((await call(client, "list_programs")).label).toBe(SAMPLE_LABEL);
    expect((await call(client, "get_program", { id: "prog-cashout-crew" })).label).toBe(SAMPLE_LABEL);
    expect((await call(client, "compare_programs", { ids: DEMO_TRIO })).label).toBe(SAMPLE_LABEL);
  });

  it("numbers match the site for the demo trio (same compare function, approved reports only)", async () => {
    const client = await connect();
    const site = comparePrograms(DEMO_TRIO.map((id) => ROWS.find((p) => p.id === id)!), NOW);
    const remote = await call(client, "compare_programs", { ids: DEMO_TRIO });
    expect(remote.comparison).toEqual(JSON.parse(JSON.stringify(site)));
    const cards = (await call(client, "list_programs")).programs;
    for (const id of DEMO_TRIO) {
      const siteCard = toProgramCard(ROWS.find((p) => p.id === id)!, approvedOnly(id), NOW);
      expect(cards.find((c: { id: string }) => c.id === id)).toEqual(JSON.parse(JSON.stringify(siteCard)));
    }
  });

  it("keeps hidden-below-3: a program with fewer than 3 known answers shows no counts", async () => {
    const client = await connect();
    const cards = (await call(client, "list_programs")).programs as { id: string; outcome: { kind: string } }[];
    const hidden = cards.filter((c) => c.outcome.kind === "hidden");
    expect(hidden.length).toBeGreaterThan(0);
    for (const c of hidden) expect(c.outcome).toEqual({ kind: "hidden" });
  });

  it("the shared database query asks for approved reports only", () => {
    expect(APPROVED_REPORTS).toEqual({ where: { status: "approved" } });
  });
});

describe("remote MCP guards", () => {
  it("only POST: every other method gets 405 with Allow: POST", async () => {
    const h = handler();
    for (const method of ["GET", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"]) {
      const res = await h(new Request(URL_, { method }));
      expect(res.status, method).toBe(405);
      expect(res.headers.get("allow")).toBe("POST");
    }
  });

  it("MCP_REMOTE_DISABLED turns it off with a 404 for every method, before anything else", async () => {
    const source = { ...seedSource, listActive: vi.fn(seedSource.listActive) };
    const h = handler({ disabled: () => true, source });
    expect((await h(post(RPC))).status).toBe(404);
    expect((await h(new Request(URL_, { method: "GET" }))).status).toBe(404);
    expect(source.listActive).not.toHaveBeenCalled();
  });

  it("checks the real body size, not the header: a big body with a small or missing Content-Length gets 413", async () => {
    const big = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: { pad: "x".repeat(MAX_BODY_BYTES) } });
    const h = handler();
    expect((await h(post(big, { "content-length": "20" }))).status).toBe(413);
    const stream = new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(big)); c.close(); } });
    expect((await h(new Request(URL_, { method: "POST", body: stream, duplex: "half", headers: { "content-type": "application/json" } } as RequestInit))).status).toBe(413);
    expect(MAX_BODY_BYTES).toBe(16 * 1024);
  });

  it("a declared Content-Length over the limit is refused without reading the body", async () => {
    const res = await handler()(post(RPC, { "content-length": String(MAX_BODY_BYTES + 1) }));
    expect(res.status).toBe(413);
  });

  it("bad JSON gets a plain 400 parse error, no details", async () => {
    const res = await handler()(post("{not json"));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error.code).toBe(-32700);
    expect(JSON.stringify(body)).not.toMatch(/at |\.ts|Unexpected token|stack/i);
  });

  it("rate limit: the 121st call in a minute from one caller gets 429 with Retry-After", async () => {
    const h = handler({ limiter: createRateLimiter({ perCaller: 120, total: 600 }) });
    for (let i = 0; i < 120; i++) expect((await h(post(RPC, { "x-forwarded-for": "198.51.100.1" }))).status).not.toBe(429);
    const res = await h(post(RPC, { "x-forwarded-for": "198.51.100.1" }));
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await h(post(RPC, { "x-forwarded-for": "198.51.100.2" }))).status).not.toBe(429);
  });

  it("input limits: an over-long id or more than 10 ids is refused by the tool's schema, not run", async () => {
    const source = { ...seedSource, getActive: vi.fn(seedSource.getActive), getActiveMany: vi.fn(seedSource.getActiveMany) };
    const client = await connect(handler({ source }));
    const long = await client.callTool({ name: "get_program", arguments: { id: "x".repeat(65) } });
    expect(long.isError).toBe(true);
    const many = await client.callTool({ name: "compare_programs", arguments: { ids: Array.from({ length: 11 }, (_, i) => `p${i}`) } });
    expect(many.isError).toBe(true);
    expect(source.getActive).not.toHaveBeenCalled();
    expect(source.getActiveMany).not.toHaveBeenCalled();
  });

  it("a slow source gives a fixed timeout answer instead of hanging", async () => {
    vi.useFakeTimers();
    try {
      const slow: ProgramSource = { ...seedSource, listActive: () => new Promise(() => {}) };
      const h = handler({ source: slow, timeoutMs: 50 });
      const pending = h(post(JSON.stringify({ jsonrpc: "2.0", id: 9, method: "tools/call", params: { name: "list_programs", arguments: {} } })));
      await vi.advanceTimersByTimeAsync(60);
      const res = await pending;
      expect(res.status).toBe(504);
      const body = await res.json();
      expect(body.error.message).toBe("Reroute took too long to answer. Try again.");
    } finally {
      vi.useRealTimers();
    }
  });

  it("a crash inside the server gives a fixed 500 answer with no stack trace or database text", async () => {
    const h = handler({
      source: {
        ...seedSource,
        listActive: async () => {
          throw new Error('connect ECONNREFUSED db.internal:5432 user "secret_user"');
        },
      },
      createServer: () => {
        throw new Error("boom at /var/task/mcp/server.ts:12");
      },
    });
    const res = await h(post(RPC));
    expect(res.status).toBe(500);
    const text = await res.text();
    expect(text).not.toMatch(/boom|server\.ts|secret_user|ECONNREFUSED|stack/i);
  });

  it("never logs a caller, a question or the request", async () => {
    const spies = [vi.spyOn(console, "log"), vi.spyOn(console, "info"), vi.spyOn(console, "warn"), vi.spyOn(console, "error")];
    try {
      const client = await connect(handler(), { "x-forwarded-for": "192.0.2.55" });
      await call(client, "get_program", { id: "prog-cashout-crew" });
      await handler()(post("{bad"));
      const printed = spies.flatMap((s) => s.mock.calls.flat()).map(String).join("\n");
      expect(printed).not.toMatch(/192\.0\.2\.55|prog-cashout-crew|tools\/call|jsonrpc/);
    } finally {
      spies.forEach((s) => s.mockRestore());
    }
  });
});

describe("review fixes (security reviewer, Dec 7)", () => {
  it("HIGH: a JSON-RPC batch (an array of messages) is refused before any database read", async () => {
    const source = { ...seedSource, listActive: vi.fn(seedSource.listActive) };
    const batch = JSON.stringify(
      Array.from({ length: 100 }, (_, i) => ({ jsonrpc: "2.0", id: i, method: "tools/call", params: { name: "list_programs", arguments: {} } })),
    );
    const res = await handler({ source })(post(batch));
    expect(res.status).toBe(400);
    expect((await res.json()).error.message).toBe("Send one request at a time.");
    expect(source.listActive).not.toHaveBeenCalled();
  });

  it("the timeout covers reading the body too (a trickling sender can't hold the call)", async () => {
    vi.useFakeTimers();
    try {
      const stream = new ReadableStream({ start() {} }); // never sends a byte, never ends
      const pending = handler({ timeoutMs: 50 })(
        new Request(URL_, { method: "POST", body: stream, duplex: "half", headers: { "content-type": "application/json" } } as RequestInit),
      );
      await vi.advanceTimersByTimeAsync(60);
      expect((await pending).status).toBe(504);
    } finally {
      vi.useRealTimers();
    }
  });

  it("an error answer from the SDK itself is replaced with our fixed words", async () => {
    // A request the SDK rejects (no Accept header for JSON and event streams): its own text must not reach the caller.
    const res = await handler()(new Request(URL_, { method: "POST", body: RPC, headers: { "content-type": "application/json", accept: "text/html" } }));
    expect(res.status).toBeGreaterThanOrEqual(400);
    const body = await res.json();
    expect(body).toEqual({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid request." } });
  });
});

describe("callerKey", () => {
  it("is not the address itself (only a salted hash is kept in memory)", () => {
    const k = callerKey(new Request(URL_, { headers: { "x-forwarded-for": "203.0.113.9, 10.0.0.1" } }));
    expect(k).not.toContain("203.0.113.9");
    expect(k).toMatch(/^[a-f0-9]{16}$/);
  });
  it("the same caller gets the same key; a different one gets another", () => {
    const a = (ip: string) => callerKey(new Request(URL_, { headers: { "x-forwarded-for": ip } }));
    expect(a("203.0.113.9")).toBe(a("203.0.113.9"));
    expect(a("203.0.113.9")).not.toBe(a("203.0.113.10"));
  });
  it("prefers Vercel's own x-vercel-forwarded-for header", () => {
    const a = (h: Record<string, string>) => callerKey(new Request(URL_, { headers: h }));
    expect(a({ "x-vercel-forwarded-for": "203.0.113.9", "x-forwarded-for": "198.51.100.1" })).toBe(a({ "x-forwarded-for": "203.0.113.9" }));
  });

  it("keys an IPv6 caller by its /64, so rotating addresses inside one network doesn't get around the limit", () => {
    const a = (ip: string) => callerKey(new Request(URL_, { headers: { "x-forwarded-for": ip } }));
    expect(a("2001:db8:1:2:aaaa::1")).toBe(a("2001:db8:1:2:bbbb::9"));
    expect(a("2001:db8:1:2::1")).not.toBe(a("2001:db8:1:3::1"));
  });

  it("uses the first address Vercel lists, and a fixed key when there is none", () => {
    const a = (h: Record<string, string>) => callerKey(new Request(URL_, { headers: h }));
    expect(a({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" })).toBe(a({ "x-forwarded-for": "203.0.113.9" }));
    expect(a({})).toBe(a({}));
  });
});
