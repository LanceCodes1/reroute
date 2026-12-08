// The report filter for every MCP database read: approved reports only, as the site's public pages do. No Prisma import,
// so tests can check it without a database.
export const APPROVED_REPORTS = { where: { status: "approved" as const } };
