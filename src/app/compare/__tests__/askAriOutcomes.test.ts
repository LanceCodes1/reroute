// U33: every Ask Ari answer (Ari, backup, quick) carries the server's outcome line for each program.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_IDS, seedComparison, seedProjection } from "@/lib/__tests__/ariFixtures";

const h = vi.hoisted(() => ({ userId: null as string | null, count: vi.fn(), askAri: vi.fn() }));

vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: h.userId }) }));
vi.mock("next/server", () => ({ after: () => {} }));
vi.mock("@/lib/prisma", () => ({
  prisma: { ariAsk: { create: async () => ({ id: "ask-1" }), count: () => h.count(), update: async () => ({}) } },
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
vi.mock("@/lib/ari/askAri", async (actual) => ({
  ...(await actual<typeof import("@/lib/ari/askAri")>()),
  askAri: (...args: unknown[]) => h.askAri(...args),
}));

import { askAriAction } from "@/app/compare/actions";

const EXPECTED = {
  "prog-cashout-crew": "2 of 11 got a job within 90 days of leaving",
  "prog-night-aide": expect.stringMatching(/^\d+ of \d+ got a job within 90 days of leaving$/),
  "prog-peer-support": expect.stringMatching(/^\d+ of \d+ got a job within 90 days of leaving$/),
};

function form(): FormData {
  const f = new FormData();
  f.set("ids", DEMO_IDS.join(","));
  return f;
}

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  h.count.mockReset().mockResolvedValue(0);
  h.askAri.mockReset().mockResolvedValue({ source: "ari", answer: { summary: "Live." } });
});

describe("askAriAction: outcome lines on every answer", () => {
  it("Ari's take", async () => {
    h.userId = "user_testPlain9";
    const s = await askAriAction(null, form());
    expect(s).toMatchObject({ ok: true, result: { source: "ari" }, outcomes: EXPECTED });
  });
  it("backup", async () => {
    h.userId = "user_testPlain9";
    h.count.mockRejectedValue(new Error("db down"));
    const s = await askAriAction(null, form());
    expect(s).toMatchObject({ ok: true, result: { source: "backup" }, outcomes: EXPECTED });
  });
  it("quick summary (signed out)", async () => {
    h.userId = null;
    const s = await askAriAction(null, form());
    expect(s).toMatchObject({ ok: true, result: { source: "quick" }, outcomes: EXPECTED });
  });
});
