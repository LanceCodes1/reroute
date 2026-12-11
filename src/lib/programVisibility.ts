// Public screens, compare and Ari only see active programs; retired ones stay on /navigator.
export const PUBLIC_PROGRAM_WHERE = { status: "active" } as const;

// Flyer Drop v2: who sent a flyer (a Clerk user id) is left out of every Program row unless a query names it
// (select: { submittedBy: true } or omit: { submittedBy: false }). Both Prisma clients (site and MCP) use this.
export const PROGRAM_OMIT = { program: { submittedBy: true } } as const;
