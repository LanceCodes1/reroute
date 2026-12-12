// Ari orb must-hold 1 (Lance, Dec 10): from a page the Clerk proxy does NOT cover (/, /programs, /routes…), a signed-in
// person gets Ari's take from the orb, not the quick summary. The real askAriAction runs; Clerk, the database and the
// model are stand-ins (no network). Here auth() fails the way Clerk does on an uncovered page.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AriClient, AriRequest } from "@/lib/ari/askAri";
import { toAriInput } from "@/lib/ari/ariInput";
import { fallbackAnswer } from "@/lib/ari/fallbackAnswer";
import { parseTapAnswers } from "@/lib/ari/tapAnswers";
import { DEMO_IDS, seedComparison, seedProjection } from "@/lib/__tests__/ariFixtures";

const OK_LOAD = { kind: "ok", comparison: seedComparison(DEMO_IDS), projection: seedProjection(DEMO_IDS), missingCount: 0, extraCount: 0 };

const h = vi.hoisted(() => ({
  load: vi.fn(),
  authenticate: vi.fn(),
  create: vi.fn(),
  count: vi.fn(),
  update: vi.fn(),
  complete: vi.fn(),
  extra: {} as Record<string, string>,
  cookie: "__session=stand-in",
  afterTasks: [] as (() => unknown)[],
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: () => Promise.reject(new Error("Clerk: auth() was called but Clerk can't detect usage of clerkMiddleware(). Please ensure the following:")),
  clerkClient: async () => ({ authenticateRequest: (req: Request, opts: unknown) => h.authenticate(req, opts) }),
}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "reroutenav.com", "x-forwarded-proto": "https", cookie: h.cookie, ...h.extra }),
}));
vi.mock("next/server", () => ({ after: (task: () => unknown) => void h.afterTasks.push(task) }));
vi.mock("@/lib/prisma", () => ({
  prisma: { ariAsk: { create: (a: unknown) => h.create(a), count: (a: unknown) => h.count(a), update: (a: unknown) => h.update(a) } },
}));
vi.mock("@/lib/loadComparison", () => ({ loadComparison: () => h.load() }));
vi.mock("@/lib/ari/anthropicClient", () => ({
  createAriClient: (): AriClient => ({ complete: (req: AriRequest) => h.complete(req) }),
}));

import { askAriAction } from "@/app/compare/actions";
import { refreshSession } from "@/lib/sessionRefresh";

function form(): FormData {
  const f = new FormData();
  f.set("ids", DEMO_IDS.join(","));
  return f;
}

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  h.afterTasks.length = 0;
  h.load.mockReset().mockResolvedValue(OK_LOAD);
  h.authenticate.mockReset();
  h.extra = {};
  h.cookie = "__session=stand-in";
  h.create.mockReset().mockResolvedValue({ id: "ask-1" });
  h.count.mockReset().mockResolvedValue(0);
  h.update.mockReset().mockResolvedValue({});
  const input = toAriInput(OK_LOAD.comparison, OK_LOAD.projection, parseTapAnswers(form()));
  h.complete.mockReset().mockResolvedValue(JSON.stringify(fallbackAnswer(input)));
});

describe("askAriAction on a page without Clerk's middleware (the orb)", () => {
  it("1. signed in (session cookie valid): Ari's take, live, the model is asked once, the ask is counted for that user", async () => {
    h.authenticate.mockResolvedValue({ isSignedIn: true, toAuth: () => ({ userId: "user_orb1" }) });
    const state = await askAriAction(null, form());
    expect(state).toMatchObject({ ok: true, access: "live", result: { source: "ari" } });
    expect(h.complete).toHaveBeenCalledTimes(1);
    expect(h.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ userId: "user_orb1" }) }));
    // The session is read from this request's own cookies, for this site, as a session token only.
    const [req, opts] = h.authenticate.mock.calls[0];
    expect((req as Request).headers.get("cookie")).toBe("__session=stand-in");
    expect((req as Request).url).toBe("https://reroutenav.com/");
    expect(opts).toMatchObject({ acceptsToken: "session_token" });
  });

  it("2. signed out: the quick summary, no model call, nothing counted", async () => {
    h.authenticate.mockResolvedValue({ isSignedIn: false, toAuth: () => ({ userId: null }) });
    const state = await askAriAction(null, form());
    expect(state).toMatchObject({ ok: true, access: expect.not.stringMatching(/^live$/), result: { source: "quick" } });
    expect(h.complete).not.toHaveBeenCalled();
    expect(h.create).not.toHaveBeenCalled();
  });

  it("3. the request check itself fails: treated as signed out (quick summary), never a thrown error", async () => {
    h.authenticate.mockRejectedValue(new Error("Clerk unreachable"));
    const state = await askAriAction(null, form());
    expect(state).toMatchObject({ ok: true, result: { source: "quick" } });
    expect(h.complete).not.toHaveBeenCalled();
  });

  it("4. a proxy's comma list in the forwarded headers uses the first value (it must not break the sign-in check)", async () => {
    h.extra = { "x-forwarded-host": "reroutenav.com, edge.internal", "x-forwarded-proto": "https,http" };
    h.authenticate.mockResolvedValue({ isSignedIn: true, toAuth: () => ({ userId: "user_orb4" }) });
    const state = await askAriAction(null, form());
    expect(state).toMatchObject({ ok: true, access: "live", result: { source: "ari" } });
    expect((h.authenticate.mock.calls[0][0] as Request).url).toBe("https://reroutenav.com/");
  });

  // Idle-tab gap (Lance, Dec 10): the session token lives about a minute. A stand-in server that only accepts a fresh cookie.
  describe("an expired session, then refreshed right before the ask", () => {
    const serverSeesSession = () =>
      h.authenticate.mockImplementation(async (req: Request) =>
        (req.headers.get("cookie") ?? "").includes("__session=fresh")
          ? { isSignedIn: true, toAuth: () => ({ userId: "user_orb5" }) }
          : { isSignedIn: false, toAuth: () => ({ userId: null }) },
      );

    it("5. without a refresh the expired cookie means the quick summary (today's behavior)", async () => {
      h.cookie = "__session=expired";
      serverSeesSession();
      expect(await askAriAction(null, form())).toMatchObject({ result: { source: "quick" } });
    });

    it("6. with the refresh first, the browser holds a fresh cookie and the person gets Ari's take", async () => {
      h.cookie = "__session=expired";
      serverSeesSession();
      const getToken = vi.fn(async () => {
        h.cookie = "__session=fresh"; // Clerk's browser SDK rewrites __session when it fetches a new token
        return "jwt";
      });
      await refreshSession(getToken);
      expect(await askAriAction(null, form())).toMatchObject({ ok: true, access: "live", result: { source: "ari" } });
      expect(h.complete).toHaveBeenCalledTimes(1);
    });

    it("7. the refresh fails: nothing changes, the ask still goes through (quick summary here)", async () => {
      h.cookie = "__session=expired";
      serverSeesSession();
      await refreshSession(async () => {
        throw new Error("Clerk unreachable");
      });
      expect(await askAriAction(null, form())).toMatchObject({ ok: true, result: { source: "quick" } });
    });
  });
});
