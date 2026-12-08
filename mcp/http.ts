import { createHash, randomBytes } from "node:crypto";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import type { ProgramSource } from "./data";
import type { RateLimiter } from "./rateLimit";
import { createRerouteServer } from "./server";

// The remote MCP endpoint (POST /api/mcp): Streamable HTTP, stateless (a fresh server per request, no sessions), JSON
// answers. Read-only, no sign-in. Guards run before any database read: off switch, POST only, rate limit, body size.
// Nothing here logs a caller, a question or a request; errors answer with fixed words.
export const MAX_BODY_BYTES = 16 * 1024;
export const TIMEOUT_MS = 8_000;

export interface McpHandlerDeps {
  source: ProgramSource;
  now: () => Date;
  limiter: RateLimiter;
  disabled: () => boolean;
  clock?: () => number;
  timeoutMs?: number;
  createServer?: (source: ProgramSource, now: () => Date) => McpServer;
}

// A random salt per server instance: the key can't be turned back into an address, and it changes on every cold start.
const SALT = randomBytes(16);

// Who is calling, for the rate limit only: a salted hash of the first address Vercel lists. Never logged or stored.
// Prefers Vercel's own header; an IPv6 caller is keyed by its /64, so rotating addresses inside one network counts as one.
export function callerKey(request: Request): string {
  const first = (name: string) => request.headers.get(name)?.split(",")[0]?.trim();
  const address = first("x-vercel-forwarded-for") || first("x-forwarded-for") || request.headers.get("x-real-ip")?.trim() || "unknown";
  return createHash("sha256").update(SALT).update(networkOf(address)).digest("hex").slice(0, 16);
}

function networkOf(address: string): string {
  if (!address.includes(":")) return address;
  const [head, tail = ""] = address.toLowerCase().split("::");
  const left = head ? head.split(":") : [];
  const right = address.includes("::") && tail ? tail.split(":") : [];
  const groups = address.includes("::") ? [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right] : left;
  return groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":") + "::/64";
}

const rpcError = (status: number, code: number, message: string, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code, message } }), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", ...headers },
  });

const TOO_BIG = () => rpcError(413, -32600, "Request too large.");

// Reads the body up to the limit, counting real bytes (a missing or false Content-Length can't get past it).
async function readCapped(request: Request): Promise<string | null> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

export function createMcpHandler(deps: McpHandlerDeps) {
  const clock = deps.clock ?? Date.now;
  const timeoutMs = deps.timeoutMs ?? TIMEOUT_MS;
  const createServer = deps.createServer ?? createRerouteServer;

  return async function handle(request: Request): Promise<Response> {
    // The off switch comes first: when it is on, the endpoint doesn't exist.
    if (deps.disabled()) return new Response("Not found", { status: 404 });
    if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers: { allow: "POST" } });

    const take = deps.limiter.take(callerKey(request), clock());
    if (!take.ok) {
      return rpcError(429, -32000, "Too many requests. Try again in a minute.", { "retry-after": String(take.retryAfterSeconds) });
    }

    const declared = Number(request.headers.get("content-length"));
    if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return TOO_BIG();

    let timer: ReturnType<typeof setTimeout> | undefined;
    let server: McpServer | undefined;
    let transport: WebStandardStreamableHTTPServerTransport | undefined;
    // One timeout for the whole request, reading the body included.
    const timedOut = new Promise<Response>((resolve) => {
      timer = setTimeout(() => resolve(rpcError(504, -32001, "Reroute took too long to answer. Try again.")), timeoutMs);
    });
    const work = async (): Promise<Response> => {
      const text = await readCapped(request);
      if (text === null) return TOO_BIG();
      let parsedBody: unknown;
      try {
        parsedBody = JSON.parse(text);
      } catch {
        return rpcError(400, -32700, "Parse error.");
      }
      // One message per request: a JSON-RPC batch could run up to 100 tool calls on one rate-limit count.
      if (Array.isArray(parsedBody)) return rpcError(400, -32600, "Send one request at a time.");

      server = createServer(deps.source, deps.now);
      transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
      await server.connect(transport);
      const response = await transport.handleRequest(request, { parsedBody });
      // The SDK's own error answers can carry its text; send fixed words instead.
      if (response.status >= 400) return rpcError(response.status, -32600, "Invalid request.");
      return response;
    };
    try {
      return await Promise.race([work(), timedOut]);
    } catch {
      return rpcError(500, -32603, "Something went wrong. Try again.");
    } finally {
      if (timer) clearTimeout(timer);
      // Stateless: nothing outlives the request.
      transport?.close().catch(() => {});
      server?.close().catch(() => {});
    }
  };
}
