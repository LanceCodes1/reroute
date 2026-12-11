import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Flyer Drop v2: POST /api/flyer-drop/participant. Any signed-in person, 3 reads a Pacific day, its own off switch.
// Clerk and Claude are replaced, so no real call is ever made.
const clerk = vi.hoisted(() => ({ auth: vi.fn(), currentUser: vi.fn(), updateUserMetadata: vi.fn() }));
vi.mock("@clerk/nextjs/server", () => ({
  auth: clerk.auth,
  currentUser: clerk.currentUser,
  clerkClient: async () => ({ users: { updateUserMetadata: clerk.updateUserMetadata } }),
}));
const read = vi.hoisted(() => vi.fn());
vi.mock("@/lib/flyer/flyerClient", () => ({ createFlyerClient: () => ({ read }) }));

const SAMPLE = readFileSync("e2e/fixtures/sample-flyer.png");
const post = () => {
  const form = new FormData();
  form.append("photo", new Blob([new Uint8Array(SAMPLE)], { type: "image/png" }), "flyer.png");
  return new Request("https://reroutenav.com/api/flyer-drop/participant", { method: "POST", body: form });
};

beforeEach(() => {
  clerk.auth.mockResolvedValue({ userId: "user_p" });
  clerk.currentUser.mockResolvedValue({ publicMetadata: {}, privateMetadata: {} });
  clerk.updateUserMetadata.mockResolvedValue({});
  read.mockResolvedValue(JSON.stringify({ kind: "program_flyer", name: "Harbor Lights Apprenticeship", orgName: "Harbor Lights (sample)" }));
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("/api/flyer-drop/participant", () => {
  it("1. has a 30 s time limit", async () => {
    expect((await import("../route")).maxDuration).toBe(30);
  });

  it("2. either off switch: 404 before any sign-in check or AI call", async () => {
    const route = await import("../route");
    for (const name of ["FLYER_DROP_PARTICIPANTS_DISABLED", "FLYER_DROP_DISABLED"]) {
      vi.stubEnv(name, "1");
      expect((await route.POST(post())).status).toBe(404);
      vi.unstubAllEnvs();
    }
    expect(clerk.auth).not.toHaveBeenCalled();
    expect(read).not.toHaveBeenCalled();
  });

  it("3. signed out: 401 with the participant line; no AI call", async () => {
    const route = await import("../route");
    clerk.auth.mockResolvedValueOnce({ userId: null });
    const res = await route.POST(post());
    expect(res.status).toBe(401);
    expect((await res.json()).message).toBe("Sign in to send a flyer.");
    expect(read).not.toHaveBeenCalled();
  });

  it("4. a signed-in person without any role gets a draft; the count goes to its own key only", async () => {
    const route = await import("../route");
    const res = await route.POST(post());
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const [id, update] = clerk.updateUserMetadata.mock.calls[0];
    expect(id).toBe("user_p");
    expect(Object.keys(update.privateMetadata)).toEqual(["flyerDropParticipant"]);
  });

  it("5. the 4th read of the day: 429, no AI call", async () => {
    const route = await import("../route");
    const day = new Date();
    const { startOfPacificDay } = await import("@/lib/startOfPacificDay");
    clerk.currentUser.mockResolvedValueOnce({
      publicMetadata: {},
      privateMetadata: { flyerDropParticipant: { day: startOfPacificDay(day).toISOString(), count: 3 } },
    });
    expect((await route.POST(post())).status).toBe(429);
    expect(read).not.toHaveBeenCalled();
  });

  it("6. one reading at a time per person: a second request while the first reads gets 429 busy", async () => {
    const route = await import("../route");
    let finish!: (v: string) => void;
    read.mockImplementationOnce(() => new Promise<string>((r) => (finish = r)));
    const first = route.POST(post());
    await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(1));
    const second = await route.POST(post());
    expect(second.status).toBe(429);
    expect((await second.json()).reason).toBe("busy");
    finish(JSON.stringify({ kind: "program_flyer", name: "Harbor Lights Apprenticeship", orgName: "Harbor Lights (sample)" }));
    expect((await first).status).toBe(200);
  });

  it("7. GET is not allowed", async () => {
    expect((await import("../route")).GET().status).toBe(405);
  });
});
