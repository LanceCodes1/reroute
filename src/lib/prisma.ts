import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { PROGRAM_OMIT } from "@/lib/programVisibility";

// Reuse one client per process; dev hot reloads would otherwise open a new pool on every edit.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createPrismaClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set. Add it to .env (never commit that file).");
  }
  // Prisma 7 needs a driver adapter; pg pool connects to Neon using the URL.
  const adapter = new PrismaPg(connectionString);
  // PROGRAM_OMIT: submittedBy (a participant's Clerk id) never rides along in a program row by default.
  return new PrismaClient({ adapter, omit: PROGRAM_OMIT });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

// Cache on globalThis outside production so hot reloads keep the same client.
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
