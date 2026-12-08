// U33: the action passes the loaded program details into Ari's input.
import { expect, it, vi } from "vitest";
import { DEMO_IDS, seedComparison, seedProjection } from "@/lib/__tests__/ariFixtures";

const h = vi.hoisted(() => ({ askAri: vi.fn() }));
const DETAILS = { requirements: ["TB test"], format: "In person", whatYouDo: ["Overnight check-ins"], rules: "Be on time." };

vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: "user_testPlain9" }) }));
vi.mock("next/server", () => ({ after: () => {} }));
vi.mock("@/lib/prisma", () => ({
  prisma: { ariAsk: { create: async () => ({ id: "ask-1" }), count: async () => 0, update: async () => ({}) } },
}));
vi.mock("@/lib/loadComparison", () => ({
  loadComparison: async () => ({
    kind: "ok",
    comparison: seedComparison(DEMO_IDS),
    projection: seedProjection(DEMO_IDS),
    details: Object.fromEntries(DEMO_IDS.map((id) => [id, DETAILS])),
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

it("Ari's input has each program's details", async () => {
  h.askAri.mockResolvedValue({ source: "ari", answer: { summary: "Live." } });
  const f = new FormData();
  f.set("ids", DEMO_IDS.join(","));
  await askAriAction(null, f);
  const input = h.askAri.mock.calls[0][0];
  expect(input.programs.map((p: { details: unknown }) => p.details)).toEqual([DETAILS, DETAILS, DETAILS]);
});
