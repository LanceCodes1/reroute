import { describe, expect, it, vi } from "vitest";
import {
  FLYER_SEND_DAILY_CAP,
  SEND_MESSAGES,
  submitFlyerDraft,
  type SubmitDeps,
} from "@/lib/flyer/submitFlyer";

// Flyer Drop v2: a signed-in participant sends a reviewed draft. It is saved as pending, hidden from every public page
// until a navigator approves it. The server sets status, sender, conditions and verification; the form never can.
const NOW = new Date("2026-12-10T18:00:00Z"); // 10 AM Pacific
const START_OF_DAY = new Date("2026-12-10T08:00:00Z"); // midnight Pacific
const ME = "user_participant";
type DB = SubmitDeps["db"];
const GOOD = { name: "Harbor Lights Apprenticeship", orgName: "Harbor Lights (sample)", payType: "hourly", payAmount: "18.50" };

function makeDeps(over: { userId?: string | null; sent?: number; waiting?: number; disabled?: boolean } = {}) {
  const db = {
    countSentSince: vi.fn<DB["countSentSince"]>(async () => over.sent ?? 0),
    countWaiting: vi.fn<DB["countWaiting"]>(async () => over.waiting ?? 0),
    createPending: vi.fn<DB["createPending"]>(async () => ({ id: "new-id" })),
  };
  const deps: SubmitDeps = {
    disabled: over.disabled ?? false,
    getUserId: async () => (over.userId === undefined ? ME : over.userId),
    db,
    now: () => NOW,
  };
  return { deps, db };
}

describe("submitFlyerDraft", () => {
  it("1. off switch first: nothing read, nothing written", async () => {
    const { deps, db } = makeDeps({ disabled: true });
    expect(await submitFlyerDraft(deps, GOOD)).toEqual({ ok: false, reason: "off", message: SEND_MESSAGES.off });
    expect(db.countWaiting).not.toHaveBeenCalled();
    expect(db.createPending).not.toHaveBeenCalled();
  });

  it("2. signed out is refused before any database call", async () => {
    const { deps, db } = makeDeps({ userId: null });
    expect(await submitFlyerDraft(deps, GOOD)).toEqual({ ok: false, reason: "signed_out", message: SEND_MESSAGES.signedOut });
    expect(db.countSentSince).not.toHaveBeenCalled();
    expect(db.createPending).not.toHaveBeenCalled();
  });

  it("3. an invalid draft comes back with the form's own messages, and nothing is counted or written", async () => {
    const { deps, db } = makeDeps();
    const r = await submitFlyerDraft(deps, { ...GOOD, name: "" });
    expect(r.ok).toBe(false);
    expect(r).toMatchObject({ reason: "invalid", errors: { name: expect.any(String) } });
    expect(db.createPending).not.toHaveBeenCalled();
  });

  it("4. one waiting per person: a second send while one waits is refused", async () => {
    const { deps, db } = makeDeps({ waiting: 1 });
    expect(await submitFlyerDraft(deps, GOOD)).toEqual({ ok: false, reason: "waiting", message: SEND_MESSAGES.waiting });
    expect(db.countWaiting).toHaveBeenCalledWith(ME);
    expect(db.createPending).not.toHaveBeenCalled();
  });

  it("5. three sends a Pacific day: the fourth is refused, counted from midnight Pacific", async () => {
    expect(FLYER_SEND_DAILY_CAP).toBe(3);
    const { deps, db } = makeDeps({ sent: 3 });
    expect(await submitFlyerDraft(deps, GOOD)).toEqual({ ok: false, reason: "cap", message: SEND_MESSAGES.cap });
    expect(db.countSentSince).toHaveBeenCalledWith(ME, START_OF_DAY);
    expect(db.createPending).not.toHaveBeenCalled();
  });

  it("6. a good send is saved as pending with the caller as sender, and says how many are left today", async () => {
    const { deps, db } = makeDeps({ sent: 1 });
    expect(await submitFlyerDraft(deps, GOOD)).toEqual({ ok: true, id: "new-id", remaining: 1 });
    const data = db.createPending.mock.calls[0][0];
    expect(data).toMatchObject({
      name: "Harbor Lights Apprenticeship",
      payType: "hourly",
      payAmountCents: 1850,
      status: "pending",
      submittedBy: ME,
      conditionsStatus: "unknown",
      verificationStatus: "UNVERIFIED",
      lastConfirmedAt: null,
    });
  });

  it("7. the form can't set status, sender, conditions, verification or confirmation (server values win)", async () => {
    const { deps, db } = makeDeps();
    await submitFlyerDraft(deps, {
      ...GOOD,
      status: "active",
      submittedBy: "user_someone_else",
      conditionsStatus: "confirmed",
      verificationStatus: "VERIFIED",
      lastConfirmedAt: "2026-12-01",
    });
    const data = db.createPending.mock.calls[0][0];
    expect(data.status).toBe("pending");
    expect(data.submittedBy).toBe(ME);
    expect(data.conditionsStatus).toBe("unknown");
    expect(data.verificationStatus).toBe("UNVERIFIED");
    expect(data.lastConfirmedAt).toBeNull();
  });

  it("8. the database stand-in has no update or delete: a send only ever creates", () => {
    const { db } = makeDeps();
    expect(Object.keys(db).sort()).toEqual(["countSentSince", "countWaiting", "createPending"]);
  });

  it("9. the plain messages are Lance's approved wording", () => {
    expect(SEND_MESSAGES.waiting).toBe("You already have a flyer waiting for a navigator. You can send another once it's checked.");
    expect(SEND_MESSAGES.sent).toBe("Sent. A navigator will check it before it shows up.");
  });
});
