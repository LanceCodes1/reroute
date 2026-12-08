// The MCP server's own small database pool (review fix, Dec 7): a few connections, and every query has a time limit under
// the endpoint's 8 s timeout, so a slow or hung MCP call can't hold the site's connections or keep a query running.
// No Prisma import, so tests can check it without a database.
export const MCP_POOL = {
  max: 3,
  statement_timeout: 5_000, // Postgres cancels a query after 5 s
  query_timeout: 6_000, // the driver gives up after 6 s
  connectionTimeoutMillis: 3_000,
  idleTimeoutMillis: 10_000,
} as const;
