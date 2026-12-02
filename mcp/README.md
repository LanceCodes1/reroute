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

## Connect it to Claude Desktop

1. Clone the repo and run `npm install`. This also generates the Prisma client.
2. Open Claude Desktop → Settings → Developer → Edit Config. That opens `claude_desktop_config.json`.
3. Add the server, using your own absolute path and your own database URL:

```json
{
  "mcpServers": {
    "reroute": {
      "command": "npx",
      "args": ["tsx", "/ABSOLUTE/PATH/TO/reroute/mcp/index.ts"],
      "env": {
        "DATABASE_URL": "<your Postgres connection string>"
      }
    }
  }
}
```

4. Restart Claude Desktop. Ask "List the Reroute programs" or "Compare prog-cashout-crew and prog-gold-coast-solar."

**Your `DATABASE_URL` goes only in your own Claude Desktop config.** Never commit it, and never paste it into this repo, an issue, or a chat. Use a read-only database role if you have one.

If Claude Desktop can't find `npx`, set `"command"` to the full path. You can get it from `which npx`.

## Develop

- Tests: `npx vitest run mcp`. They use the seed data, so no database is needed.
- Manual run: `npx tsx --env-file=.env mcp/index.ts`. It speaks MCP over stdin and stdout, and logs only to stderr.
