import { afterEach, describe, expect, it, vi } from "vitest";

// B2: POST /api/mcp wiring. The database module is replaced, so these tests never touch a database.
vi.mock("../../../../../mcp/data", () => ({
  prismaSource: { listActive: async () => [], getActive: async () => null, getActiveMany: async () => [] },
}));

const URL_ = "https://reroutenav.com/api/mcp";
const RPC = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} });
const post = () =>
  new Request(URL_, { method: "POST", body: RPC, headers: { "content-type": "application/json", accept: "application/json, text/event-stream" } });

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("/api/mcp route", () => {
  it("answers POST with the three tools", async () => {
    const route = await import("../route");
    const res = await route.POST(post());
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.result.tools.map((t: { name: string }) => t.name).sort()).toEqual(["compare_programs", "get_program", "list_programs"]);
  });

  it("every other method gets 405 (Next's own defaults are not used)", async () => {
    const route = await import("../route");
    for (const m of ["GET", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"] as const) {
      const res = await route[m](new Request(URL_, { method: m }));
      expect(res.status, m).toBe(405);
    }
  });

  it("MCP_REMOTE_DISABLED=1 turns it off with a 404, read on every request", async () => {
    const route = await import("../route");
    vi.stubEnv("MCP_REMOTE_DISABLED", "1");
    expect((await route.POST(post())).status).toBe(404);
    vi.stubEnv("MCP_REMOTE_DISABLED", "");
    expect((await route.POST(post())).status).toBe(200);
  });

  it("has its own short time limit, so a slow call can't hold a function for long", async () => {
    const route = await import("../route");
    expect(route.maxDuration).toBe(10);
  });
});
