// U31b: Ask Ari runs as a Server Action on /compare, so the page's maxDuration is its Vercel time limit.
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} })); // no database
vi.mock("@/lib/loadComparison", () => ({ loadComparison: async () => ({ kind: "empty" }) }));
import { maxDuration } from "@/app/compare/page";
import { ARI_TIMEOUT_MS } from "@/lib/ari/askAri";

describe("compare page maxDuration", () => {
  it("is set to 30 seconds", () => {
    expect(maxDuration).toBe(30);
  });

  it("leaves at least 5 s past Ari's 20 s budget for the DB calls around it", () => {
    expect(maxDuration * 1000 - ARI_TIMEOUT_MS).toBeGreaterThanOrEqual(5_000);
  });
});
