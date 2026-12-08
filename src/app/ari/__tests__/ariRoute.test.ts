// U39: Ask Ari has its own page. Its Server Action POSTs to /ari and calls auth(), so Clerk must run there, and the page's
// maxDuration is the action's Vercel time limit.
import { describe, expect, it, vi } from "vitest";

vi.mock("@clerk/nextjs/server", () => ({ clerkMiddleware: () => () => undefined }));
vi.mock("@/lib/prisma", () => ({ prisma: {} })); // no database
vi.mock("@/lib/loadComparison", () => ({ loadComparison: async () => ({ kind: "empty" }) }));
import { config } from "@/proxy";
import { maxDuration } from "@/app/ari/page";
import { ARI_TIMEOUT_MS } from "@/lib/ari/askAri";

describe("proxy matcher", () => {
  // Without /ari, auth() fails there and signed-in people silently get the quick summary.
  it("runs Clerk on /ari", () => {
    expect(config.matcher).toContain("/ari");
  });
  it("still runs Clerk where it did before", () => {
    for (const path of ["/navigator/:path*", "/sign-in/:path*", "/compare"]) expect(config.matcher).toContain(path);
  });
});

describe("/ari maxDuration", () => {
  it("is set to 30 seconds, like Compare", () => {
    expect(maxDuration).toBe(30);
  });
  it("leaves at least 5 s past Ari's 20 s budget for the DB calls around it", () => {
    expect(maxDuration * 1000 - ARI_TIMEOUT_MS).toBeGreaterThanOrEqual(5_000);
  });
});
