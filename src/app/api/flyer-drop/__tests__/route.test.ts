import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Flyer Drop: POST /api/flyer-drop wiring. Clerk and Claude are replaced, so no real call is ever made.
const clerk = vi.hoisted(() => ({
  auth: vi.fn(),
  currentUser: vi.fn(),
  updateUserMetadata: vi.fn(),
}));
vi.mock("@clerk/nextjs/server", () => ({
  auth: clerk.auth,
  currentUser: clerk.currentUser,
  clerkClient: async () => ({ users: { updateUserMetadata: clerk.updateUserMetadata } }),
}));
const read = vi.hoisted(() => vi.fn());
vi.mock("@/lib/flyer/flyerClient", () => ({ createFlyerClient: () => ({ read }) }));

const SAMPLE = readFileSync("e2e/fixtures/sample-flyer.png");
const post = (bytes: Buffer | null = SAMPLE, name = "flyer.png") => {
  const form = new FormData();
  if (bytes) form.append("photo", new Blob([new Uint8Array(bytes)], { type: "image/png" }), name);
  return new Request("https://reroutenav.com/api/flyer-drop", { method: "POST", body: form });
};

beforeEach(() => {
  clerk.auth.mockResolvedValue({ userId: "user_nav" });
  clerk.currentUser.mockResolvedValue({ publicMetadata: { role: "navigator" }, privateMetadata: {} });
  clerk.updateUserMetadata.mockResolvedValue({});
  read.mockResolvedValue(JSON.stringify({ name: "Pier Nine Kitchen Crew", orgName: "Pier Nine Community Kitchen" }));
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("/api/flyer-drop route", () => {
  it("has a 30 s time limit", async () => {
    const route = await import("../route");
    expect(route.maxDuration).toBe(30);
  });

  it("FLYER_DROP_DISABLED=1: 404 before any sign-in check or Claude call; read on every request", async () => {
    const route = await import("../route");
    vi.stubEnv("FLYER_DROP_DISABLED", "1");
    expect((await route.POST(post())).status).toBe(404);
    expect(clerk.auth).not.toHaveBeenCalled();
    expect(read).not.toHaveBeenCalled();
    vi.stubEnv("FLYER_DROP_DISABLED", "");
    expect((await route.POST(post())).status).toBe(200);
  });

  it("signed out: 401; signed in but not a navigator: 403; Claude never called", async () => {
    const route = await import("../route");
    clerk.auth.mockResolvedValueOnce({ userId: null });
    expect((await route.POST(post())).status).toBe(401);
    clerk.currentUser.mockResolvedValueOnce({ publicMetadata: { role: "user" }, privateMetadata: {} });
    expect((await route.POST(post())).status).toBe(403);
    expect(read).not.toHaveBeenCalled();
  });

  it("a navigator gets the draft; the count goes to Clerk private metadata; the answer is never cached", async () => {
    const route = await import("../route");
    const res = await route.POST(post());
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = await res.json();
    expect(body.values.name).toBe("Pier Nine Kitchen Crew");
    expect(body.banner).toBe("AI draft from a flyer: check every field.");
    expect(clerk.updateUserMetadata).toHaveBeenCalledWith("user_nav", {
      privateMetadata: { flyerDrop: { day: expect.any(String), count: 1 } },
    });
    // The image is sent to Claude as bytes, never echoed back.
    expect(JSON.stringify(body)).not.toContain(SAMPLE.subarray(0, 64).toString("base64"));
  });

  it("a file pretending to be a PNG is refused by its bytes (415)", async () => {
    const route = await import("../route");
    expect((await route.POST(post(Buffer.from("%PDF-1.7 not an image"), "flyer.png"))).status).toBe(415);
    expect((await route.POST(post(null))).status).toBe(400);
  });

  it("review fix: signed out or not a navigator is refused before the upload is read; an oversized upload is refused by its declared size", async () => {
    const route = await import("../route");
    const req = post();
    const formData = vi.spyOn(req, "formData");
    clerk.auth.mockResolvedValueOnce({ userId: null });
    expect((await route.POST(req)).status).toBe(401);
    expect(formData).not.toHaveBeenCalled();
    const big = new Request("https://reroutenav.com/api/flyer-drop", {
      method: "POST",
      body: "x",
      headers: { "content-length": String(5 * 1024 * 1024) },
    });
    const bigForm = vi.spyOn(big, "formData");
    expect((await route.POST(big)).status).toBe(413);
    expect(bigForm).not.toHaveBeenCalled();
    expect(read).not.toHaveBeenCalled();
  });

  it("review fix: one flyer at a time per navigator; a second one while the first is read is refused (no second Claude call)", async () => {
    const route = await import("../route");
    let finish: (v: string) => void = () => {};
    read.mockImplementationOnce(() => new Promise<string>((r) => (finish = r)));
    const first = route.POST(post());
    await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(1));
    const second = await route.POST(post());
    expect(second.status).toBe(429);
    expect((await second.json()).reason).toBe("busy");
    finish(JSON.stringify({ name: "Pier Nine Kitchen Crew", orgName: "Pier Nine Community Kitchen" }));
    expect((await first).status).toBe(200);
    expect(read).toHaveBeenCalledTimes(1);
    expect((await route.POST(post())).status).toBe(200); // free again afterwards
  });

  it("live fix: a Claude failure logs one safe line (reason, Claude's error type and status), never the image or the flyer", async () => {
    const route = await import("../route");
    const { FlyerCallError } = await import("@/lib/flyer/readFlyer");
    read.mockRejectedValueOnce(new FlyerCallError("invalid_request_error", 400));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const res = await route.POST(post());
    expect(res.status).toBe(502);
    expect((await res.json()).reason).toBe("error"); // the browser still gets only the plain message
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]).toEqual(["[flyer] error type=invalid_request_error status=400"]);
    warn.mockRestore();
  });

  it("only POST: other methods get 405", async () => {
    const route = await import("../route");
    expect((await route.GET()).status).toBe(405);
  });
});
