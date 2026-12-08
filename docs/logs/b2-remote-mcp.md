# B2: remote MCP server at reroutenav.com/api/mcp (Mon Dec 7, 2026)

**Task (Lance, plan approved):** a remote MCP endpoint so anyone can connect Reroute to Claude. Path `/api/mcp`; Streamable HTTP, stateless; the same 3 read-only tools and shared logic; approved reports only, hidden-below-3 and "Sample data" kept; numbers match the site; 120/min per caller, 600/min total, in memory (no schema change); on by default, `MCP_REMOTE_DISABLED=1` → 404; POST only, other methods 405; real body size checked; never log or store IPs, questions or request contents; no stack traces or database errors in answers; a slow or failing MCP call must not affect the site; the local stdio server keeps working. Tests first, no installs, no existing test changed. Branch `b2-remote-mcp` off origin/main `c6ff2c7`, with Lane B's docs-only log `bc5532a` cherry-picked first (as `a9ae007`).

**Built:**
- `src/app/api/mcp/route.ts`: every HTTP method goes to one handler (so non-POST gets our 405, not Next's default), `maxDuration = 10`. Clerk doesn't run there (`src/proxy.ts` doesn't match `/api`).
- `mcp/http.ts` `createMcpHandler`: in order, the off switch (404), POST only (405, `Allow: POST`), the rate limit (429 with `Retry-After`), a declared size over 16 KB (413), then the body is read counting real bytes (413 past 16 KB, whatever the header says), JSON parse (400 "Parse error."), a JSON-RPC batch is refused (400 "Send one request at a time."), then a fresh MCP server and the SDK's web-standard Streamable HTTP transport, stateless with JSON answers, per request. One 8 s timeout covers the whole request, body included (504). Any SDK error answer (status 400 or more) is replaced with fixed words; any crash gives a fixed 500. Nothing is logged.
- `mcp/rateLimit.ts`: fixed one-minute windows, 120 per caller and 600 in total, counts dropped every minute (memory bounded). The caller key is a salted SHA-256 (salt random per instance) of Vercel's `x-vercel-forwarded-for` (then `x-forwarded-for`, then `x-real-ip`), with IPv6 keyed by its /64. The address itself is never kept.
- `mcp/data.ts`: the MCP server (remote and local) now reads through its own small Prisma client and pool (`mcp/pool.ts`: 3 connections, 5 s statement timeout, 6 s query timeout, 3 s connect timeout), separate from the site's, so a slow MCP call can't hold the site's connections. Reports are filtered to approved in the query (`mcp/queries.ts`), as the site's public pages do.
- `mcp/server.ts`: input limits on the tools (an id up to 64 characters; at most 10 ids to compare, of which the site's parser keeps 3). The 3 tools were already marked read-only (`readOnlyHint`, not destructive, idempotent) and still are.
- `mcp/README.md`: how to connect the remote server in Claude.
- Not touched: the site's pages, Ari, `compare/actions.ts`, prisma schema, `src/lib/prisma.ts`, existing tests.

**Tests (all new; no existing test changed):** `mcp/__tests__/rateLimit.test.ts` (7), `mcp/__tests__/http.test.ts` (24), `mcp/__tests__/pool.test.ts` (1), `src/app/api/mcp/__tests__/route.test.ts` (4). Red first (missing modules), then green; the review fixes were red then green again. The HTTP tests drive the endpoint with the MCP SDK's own `StreamableHTTPClientTransport`: the three read-only tools, the "Sample data" label on every answer, the demo trio's comparison and cards equal to the site's own `comparePrograms` / `toProgramCard` output, hidden-below-3, 405s, 404 off switch, 413 on real bytes (including a missing or false Content-Length and a stream), 400 on bad JSON and batches, 429 on the 121st call, schema limits refused before any database read, 504 on a slow source and on a stalled body, fixed 500 with no stack or database text, no logging of a caller or request, the caller key.

**Verified:**
- vitest 1336 passing (86 files) · tsc clean · lint clean · build OK (`/api/mcp` dynamic)
- Full local e2e: 86 passed, 1 skipped (N6)
- Local production build, MCP SDK client over Streamable HTTP, real database (read-only): all 3 tools, read-only, every answer labeled; 25 programs (22 shown, 3 hidden below 3); for the demo trio (CashOut Crew 2 of 11, Overnight Resident Aide 6 of 7, Peer Support 7 of 8) pay and outcome match the site's program pages. `curl`: GET/PUT/DELETE/OPTIONS/HEAD 405, a 20 KB body 413, a batch 400. The server's own log showed no request content.
- Local stdio server (Claude Desktop's backup), MCP SDK stdio client: same 3 tools and the same counts.
- Security reviewer (fresh subagent, task text verbatim): 1 high, fixed (a JSON-RPC batch of 100 messages made 100 database queries on one rate-limit count; batches are now refused). Mediums fixed: the timeout didn't stop database work (own small pool with statement and query timeouts); `maxDuration` and a possibly shared instance (same pool fix; the timeout now covers the whole request). Lows: stalled body (fixed), the SDK's own error text (replaced with fixed words), caller identity (Vercel's header first, IPv6 /64). Low left as is: report rows are read with every column; today's output copies only computed fields, but a future change could leak reporter ids (needs a narrower shared type; listed for later).
- Smoke on preview (SMOKE_REQUIRE_ARI=1): pending
- MCP SDK client against the preview: pending

**How Lance connects it (Claude Max):** Claude → Settings → Connectors → Add custom connector → name "Reroute", URL `https://reroutenav.com/api/mcp`, no sign-in. Only production works for this (previews are behind Vercel Authentication).

**Known limitations:**
- Rate counts are per Vercel instance, so the real ceiling is 120/600 per instance; they reset on a cold start. Calls from Claude come from Anthropic's servers, so many Claude users can share one caller key.
- The off switch is an env var: changing it needs a redeploy (about 2 minutes). A Vercel Firewall rule on `/api/mcp` would be instant.
- I couldn't confirm in Claude's docs that claude.ai uses Streamable HTTP (vs the older SSE); the first real connect will tell.
- Report rows are fetched with all columns (see the low flag above).
