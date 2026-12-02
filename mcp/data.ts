import { prisma } from "@/lib/prisma";
import type { ProgramWithReports } from "./tools";

// The only database access in the MCP server: reads only, active programs only (same filter as the site).
export interface ProgramSource {
  listActive(): Promise<ProgramWithReports[]>;
  getActive(id: string): Promise<ProgramWithReports | null>;
  getActiveMany(ids: string[]): Promise<ProgramWithReports[]>;
}

export const prismaSource: ProgramSource = {
  listActive: () =>
    prisma.program.findMany({ where: { status: "active" }, orderBy: { name: "asc" }, include: { reports: true } }),
  getActive: (id) => prisma.program.findFirst({ where: { id, status: "active" }, include: { reports: true } }),
  getActiveMany: (ids) =>
    prisma.program.findMany({ where: { id: { in: ids }, status: "active" }, include: { reports: true } }),
};
