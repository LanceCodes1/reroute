import { prisma } from "@/lib/prisma";
import { PUBLIC_PROGRAM_WHERE } from "@/lib/programVisibility";
import { APPROVED_REPORTS } from "./queries";
import type { ProgramWithReports } from "./tools";

// The only database access in the MCP server (local and remote): reads only, with the same public filter as the site,
// and approved reports only (pending and rejected never leave the database).
export interface ProgramSource {
  listActive(): Promise<ProgramWithReports[]>;
  getActive(id: string): Promise<ProgramWithReports | null>;
  getActiveMany(ids: string[]): Promise<ProgramWithReports[]>;
}

export const prismaSource: ProgramSource = {
  listActive: () =>
    prisma.program.findMany({ where: PUBLIC_PROGRAM_WHERE, orderBy: { name: "asc" }, include: { reports: APPROVED_REPORTS } }),
  getActive: (id) => prisma.program.findFirst({ where: { id, ...PUBLIC_PROGRAM_WHERE }, include: { reports: APPROVED_REPORTS } }),
  getActiveMany: (ids) =>
    prisma.program.findMany({ where: { id: { in: ids }, ...PUBLIC_PROGRAM_WHERE }, include: { reports: APPROVED_REPORTS } }),
};
