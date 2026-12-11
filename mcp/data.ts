import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { PROGRAM_OMIT, PUBLIC_PROGRAM_WHERE } from "@/lib/programVisibility";
import { MCP_POOL } from "./pool";
import { APPROVED_REPORTS } from "./queries";
import type { ProgramWithReports } from "./tools";

// The only database access in the MCP server (local and remote): reads only, with the same public filter as the site,
// and approved reports only (pending and rejected never leave the database).
export interface ProgramSource {
  listActive(): Promise<ProgramWithReports[]>;
  getActive(id: string): Promise<ProgramWithReports | null>;
  getActiveMany(ids: string[]): Promise<ProgramWithReports[]>;
}

// Its own client and pool, separate from the site's (src/lib/prisma.ts), created on first use.
let client: PrismaClient | undefined;
function db(): PrismaClient {
  if (!client) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is not set.");
    client = new PrismaClient({ omit: PROGRAM_OMIT, adapter: new PrismaPg({ connectionString, ...MCP_POOL }) });
  }
  return client;
}

export const prismaSource: ProgramSource = {
  listActive: () =>
    db().program.findMany({ where: PUBLIC_PROGRAM_WHERE, orderBy: { name: "asc" }, include: { reports: APPROVED_REPORTS } }),
  getActive: (id) => db().program.findFirst({ where: { id, ...PUBLIC_PROGRAM_WHERE }, include: { reports: APPROVED_REPORTS } }),
  getActiveMany: (ids) =>
    db().program.findMany({ where: { id: { in: ids }, ...PUBLIC_PROGRAM_WHERE }, include: { reports: APPROVED_REPORTS } }),
};
