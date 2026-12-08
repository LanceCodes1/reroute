import { describe, expect, it } from "vitest";
import { MCP_POOL } from "../pool";

// Review fix (Dec 7): the MCP server reads through its own small pool with a statement timeout, so a slow or hung MCP call
// can't hold the site's database connections or keep queries running past the endpoint's timeout.
describe("MCP database pool", () => {
  it("is small and every query has a time limit under the endpoint's 8 s", () => {
    expect(MCP_POOL.max).toBeLessThanOrEqual(3);
    expect(MCP_POOL.statement_timeout).toBeLessThan(8_000);
    expect(MCP_POOL.query_timeout).toBeLessThan(8_000);
    expect(MCP_POOL.connectionTimeoutMillis).toBeLessThan(8_000);
  });
});
