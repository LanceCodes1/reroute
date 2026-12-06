// Hand check, kept as a real test (Lance OK, Dec 5, 2026): the raised daily limit end to end through askAriAction.
// Everything outside the action is mocked: no database, no Clerk, no model calls.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_IDS, seedComparison, seedProjection } from "@/lib/__tests__/ariFixtures";

const h = vi.hoisted(() => ({
  userId: null as string | null,
  asksToday: 0,
  askAri: vi.fn(),
  create: vi.fn(),
  count: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: h.userId }) }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    ariAsk: {
      create: (a: unknown) => h.create(a),
      count: (a: unknown) => h.count(a),
      update: (a: unknown) => h.update(a),
    },
  },
}));
vi.mock("@/lib/loadComparison", () => ({
  loadComparison: async () => ({
    kind: "ok",
    comparison: seedComparison(DEMO_IDS),
    projection: seedProjection(DEMO_IDS),
    missingCount: 0,
    extraCount: 0,
  }),
}));
vi.mock("@/lib/ari/anthropicClient", () => ({ createAriClient: () => null }));
// Only the live call is replaced; the quick and backup answers stay real.
vi.mock("@/lib/ari/askAri", async (actual) => ({
  ...(await actual<typeof import("@/lib/ari/askAri")>()),
  askAri: (...args: unknown[]) => h.askAri(...args),
}));

import { askAriAction } from "@/app/compare/actions";

// Fictional ids for tests only; real ids live in the ARI_RAISED_LIMIT_USER_IDS env var.
const LISTED = "user_testListed1";
const OTHER = "user_testListed2";
const NOT_LISTED = "user_testPlain9";

function form(): FormData {
  const f = new FormData();
  f.set("ids", DEMO_IDS.join(","));
  f.set("note", "");
  return f;
}

async function ask(userId: string | null, asksToday: number) {
  h.userId = userId;
  h.asksToday = asksToday;
  const state = await askAriAction(null, form());
  if (!state || !state.ok) throw new Error("expected an answer");
  return state;
}

beforeEach(() => {
  vi.stubEnv("ARI_RAISED_LIMIT_USER_IDS", ` ${LISTED} , ${OTHER} `);
  h.askAri.mockReset().mockResolvedValue({ source: "ari", answer: { summary: "Live answer." } });
  h.create.mockReset().mockResolvedValue({ id: "ask-1" });
  h.count.mockReset().mockImplementation(async () => h.asksToday);
  h.update.mockReset().mockResolvedValue({});
});
afterEach(() => vi.unstubAllEnvs());

describe("askAriAction: raised daily limit for allowlisted Clerk user ids", () => {
  it("1. listed user with 10 asks today: still live, and the limit shown is 50", async () => {
    const s = await ask(LISTED, 10);
    expect(s).toMatchObject({ access: "live", dailyLimit: 50 });
    expect(h.askAri).toHaveBeenCalledTimes(1);
  });

  it("2. listed user with 49 asks today: live (the 50th ask)", async () => {
    expect(await ask(OTHER, 49)).toMatchObject({ access: "live", dailyLimit: 50 });
    expect(h.askAri).toHaveBeenCalledTimes(1);
  });

  it("3. listed user with 50 asks today: over the limit, no model call, row un-charged", async () => {
    const s = await ask(LISTED, 50);
    expect(s).toMatchObject({ access: "over_limit", dailyLimit: 50 });
    expect(s.result.source).toBe("quick");
    expect(h.askAri).not.toHaveBeenCalled();
    expect(h.update).toHaveBeenCalledWith({ where: { id: "ask-1" }, data: { source: "quick" } });
  });

  it("4. user not listed with 10 asks today: over the limit at 10, no model call", async () => {
    const s = await ask(NOT_LISTED, 10);
    expect(s).toMatchObject({ access: "over_limit", dailyLimit: 10 });
    expect(h.askAri).not.toHaveBeenCalled();
  });

  it("5. user not listed with 9 asks today: live, limit 10", async () => {
    expect(await ask(NOT_LISTED, 9)).toMatchObject({ access: "live", dailyLimit: 10 });
  });

  it("6. no allowlist configured: a would-be listed user is capped at 10", async () => {
    vi.stubEnv("ARI_RAISED_LIMIT_USER_IDS", "");
    expect(await ask(LISTED, 10)).toMatchObject({ access: "over_limit", dailyLimit: 10 });
    expect(h.askAri).not.toHaveBeenCalled();
  });

  it("7. signed out: quick summary, limit 10, no rows and no model call", async () => {
    const s = await ask(null, 0);
    expect(s).toMatchObject({ access: "quick", dailyLimit: 10 });
    expect(h.create).not.toHaveBeenCalled();
    expect(h.askAri).not.toHaveBeenCalled();
  });

  it("8. count fails for a listed user: fails closed (backup, no model call)", async () => {
    h.count.mockRejectedValue(new Error("db down"));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const s = await ask(LISTED, 0);
    warn.mockRestore();
    expect(s.result.source).toBe("backup");
    expect(h.askAri).not.toHaveBeenCalled();
  });
});
