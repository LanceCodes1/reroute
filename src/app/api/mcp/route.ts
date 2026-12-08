import { createMcpHandler } from "../../../../mcp/http";
import { prismaSource } from "../../../../mcp/data";
import { PER_CALLER_PER_MINUTE, TOTAL_PER_MINUTE, createRateLimiter } from "../../../../mcp/rateLimit";

// Remote MCP endpoint for Claude's custom connectors: POST only, read-only, no sign-in (B2, Lance approved Dec 7).
// It runs in its own function; it never touches the site's pages. MCP_REMOTE_DISABLED=1 turns it off (404).
export const maxDuration = 10;

const handle = createMcpHandler({
  source: prismaSource,
  now: () => new Date(),
  limiter: createRateLimiter({ perCaller: PER_CALLER_PER_MINUTE, total: TOTAL_PER_MINUTE }),
  disabled: () => process.env.MCP_REMOTE_DISABLED === "1",
});

// Every method goes through the handler, so anything but POST gets our 405 (or the off switch's 404).
export const POST = handle;
export const GET = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
export const OPTIONS = handle;
export const HEAD = handle;
