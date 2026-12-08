# Reroute MCP server (read-only)

Lets Claude Desktop (or any MCP client) look up Reroute programs with the same numbers as the website.

**Sample data, not real opportunities.** Every response carries that label.

## Tools

| Tool | Input | Returns |
| --- | --- | --- |
| `list_programs` | none | Active programs A→Z: name, org, area, pay text, outcome ("X of Y", or hidden below 3 known answers) |
| `get_program` | `id` | One active program: pay, conditions, outcome evidence with verification counts, last confirmed date |
| `compare_programs` | `ids` (2–3) | Side-by-side rows, pay first. No score, no "best program" |

- Read-only: the server never writes, and there is no sign-in.
- Retired programs are never shown.
- Only approved outcome reports count.
- Numbers come from the site's own code (`formatPay`, `programOutcomes`, `comparePrograms`), so they match the website exactly.

## Use the hosted server (no setup)

Reroute also runs this server at `https://reroutenav.com/api/mcp` (Streamable HTTP, read-only, no sign-in, the same 3 tools and numbers).

1. In Claude, open Settings → Connectors → Add custom connector.
2. Name it Reroute and paste `https://reroutenav.com/api/mcp`. Choose no sign-in.
3. Ask Claude to list Reroute's programs or compare two or three of them.

Limits: 120 requests a minute per caller, 600 a minute in total, one message per request, 16 KB per request. The site's owner can switch it off (`MCP_REMOTE_DISABLED=1`), and then the address answers 404.

## Run it yourself in Claude Desktop (local copy)

1. Clone the repo and run `npm install`. This also generates the Prisma client.
2. Open Claude Desktop → Settings → Developer → Edit Config. That opens `claude_desktop_config.json`.
3. Add the server, using your own absolute path and your own database URL:

```json
{
  "mcpServers": {
    "reroute": {
      "command": "/ABSOLUTE/PATH/TO/reroute/node_modules/.bin/tsx",
      "args": [
        "--tsconfig", "/ABSOLUTE/PATH/TO/reroute/tsconfig.json",
        "/ABSOLUTE/PATH/TO/reroute/mcp/index.ts"
      ],
      "env": {
        "DATABASE_URL": "<your Postgres connection string>"
      }
    }
  }
}
```

4. Restart Claude Desktop. Ask "List the Reroute programs" or "Compare prog-cashout-crew and prog-gold-coast-solar."

**Your `DATABASE_URL` goes only in your own Claude Desktop config.** Never commit it, and never paste it into this repo, an issue, or a chat. Use a read-only database role if you have one.

Use absolute paths everywhere. Claude Desktop starts the server from outside the repo, so without `--tsconfig` the `@/` imports don't resolve and the server crashes on start.

If it still won't start, check that `node` is on Claude Desktop's PATH. On macOS with nvm, you may need to set `"command"` to the absolute path of `node` and pass `tsx`'s CLI path, `node_modules/tsx/dist/cli.mjs`, as the first argument.

## Develop

- Tests: `npx vitest run mcp`. They use the seed data, so no database is needed.
- Manual run: `npx tsx --env-file=.env mcp/index.ts`. It speaks MCP over stdin and stdout, and logs only to stderr.
