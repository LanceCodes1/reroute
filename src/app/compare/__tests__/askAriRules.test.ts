// U33c: every Ask Ari answer (Ari, backup, quick) carries each program's rule from the server, word for word.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SEED_PROGRAMS } from "@/data/seedData";
import { toProgramDetails } from "@/lib/ari/programDetails";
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
    details: Object.fromEntries(DEMO_IDS.map((id) => [id, toProgramDetails(SEED_PROGRAMS.find((p) => p.id === id)!)])),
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

const RULES = {
  "prog-cashout-crew": "Two missed shifts in a week ends the placement.",
  "prog-night-aide": "5 overnight shifts a week, 10 p.m. to 6 a.m.",
  "prog-peer-support": "Intern hours must be finished before the exam.",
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

describe("askAriAction: rule lines on every answer", () => {
  it("Ari's take", async () => {
    h.userId = "user_testPlain9";
    expect(await askAriAction(null, form())).toMatchObject({ ok: true, result: { source: "ari" }, rules: RULES });
  });
  it("backup", async () => {
    h.userId = "user_testPlain9";
    h.count.mockRejectedValue(new Error("db down"));
    expect(await askAriAction(null, form())).toMatchObject({ ok: true, result: { source: "backup" }, rules: RULES });
  });
  it("quick summary (signed out)", async () => {
    h.userId = null;
    expect(await askAriAction(null, form())).toMatchObject({ ok: true, result: { source: "quick" }, rules: RULES });
  });
});
