import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

// stdio entry for Claude Desktop. stdout carries the protocol, so diagnostics go to stderr only.
async function main() {
  if (!process.env.DATABASE_URL) {
    console.error("Reroute MCP: DATABASE_URL is not set. Add it to the server's env in your Claude Desktop config.");
    process.exit(1);
  }
  // Loaded only after the check: importing the Prisma client without DATABASE_URL throws a .env hint.
  const { prismaSource } = await import("./data");
  const { createRerouteServer } = await import("./server");
  await createRerouteServer(prismaSource).connect(new StdioServerTransport());
}

main().catch((error: unknown) => {
  console.error("Reroute MCP failed to start:", error instanceof Error ? error.message : error);
  process.exit(1);
});
