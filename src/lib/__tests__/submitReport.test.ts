import { describe, it, expect, vi } from "vitest";
import { submitReport, type NewReport, type SubmitDeps } from "@/lib/reports/submitReport";

const NOW = new Date("2026-12-02T05:00:00Z");
const HASH = "a".repeat(64);
const OTHER_HASH = "b".repeat(64);
const valid = { programId: "prog_1", exitMonth: "2026-03", jobWithin90Days: "yes" };
const HOUR = 60 * 60 * 1000;

// Fake DB: `existing` lists earlier reports as { programId, hash, at }.
function makeDeps(opts: { active?: boolean; existing?: { programId: string; hash: string; at: Date }[] } = {}) {
  const existing = opts.existing ?? [];
  const db = {
    programIsActive: vi.fn(async () => opts.active ?? true),
    lastSubmittedAt: vi.fn(async (programId: string, hash: string) => {
      const times = existing.filter((e) => e.programId === programId && e.hash === hash).map((e) => e.at.getTime());
      return times.length ? new Date(Math.max(...times)) : null;
    }),
    create: vi.fn<(data: NewReport) => Promise<{ id: string }>>(async () => ({ id: "rep_new" })),
  };
  const deps: SubmitDeps = { db };
  return { deps, db };
}

describe("submitReport: saves as pending", () => {
  it("1. a valid first report is created as pending, self-reported, not sample, no account", async () => {
    const { deps, db } = makeDeps();
    const r = await submitReport(deps, valid, HASH, NOW);
    expect(r).toEqual({
      ok: true,
      id: "rep_new",
      data: { programId: "prog_1", exitDate: new Date("2026-04-01T06:59:59.999Z"), jobWithin90Days: "yes" },
    });
    expect(db.create).toHaveBeenCalledTimes(1);
    expect(db.create).toHaveBeenCalledWith({
      programId: "prog_1",
      exitDate: new Date("2026-04-01T06:59:59.999Z"),
      jobWithin90Days: "yes",
      submitterHash: HASH,
      status: "pending",
      verification: "self_reported",
      reporterId: null,
      isSample: false,
    });
  });

  it("2. injected status/verification/isSample in the form never reach the database", async () => {
    const { deps, db } = makeDeps();
    await submitReport(
      deps,
      { ...valid, status: "approved", verification: "org_confirmed", isSample: "true", reporterId: "user_x" },
      HASH,
      NOW,
    );
    const saved = db.create.mock.calls[0][0];
    expect(saved.status).toBe("pending");
    expect(saved.verification).toBe("self_reported");
    expect(saved.isSample).toBe(false);
    expect(saved.reporterId).toBeNull();
  });
});

describe("submitReport: refusals touch nothing", () => {
  it.each([
    ["empty", ""],
    ["too short", "a".repeat(63)],
    ["not hex", "z".repeat(64)],
    ["upper-case hex", "A".repeat(64)],
  ])("3. a bad submitter hash (%s) is refused before any DB call", async (_l, bad) => {
    const { deps, db } = makeDeps();
    expect(await submitReport(deps, valid, bad, NOW)).toEqual({ ok: false, refused: true });
    expect(db.programIsActive).not.toHaveBeenCalled();
    expect(db.lastSubmittedAt).not.toHaveBeenCalled();
    expect(db.create).not.toHaveBeenCalled();
  });

  it("4. invalid input returns field errors with no DB call", async () => {
    const { deps, db } = makeDeps();
    const r = await submitReport(deps, { ...valid, jobWithin90Days: "maybe" }, HASH, NOW);
    expect(r).toHaveProperty("errors.jobWithin90Days");
    expect(db.programIsActive).not.toHaveBeenCalled();
    expect(db.create).not.toHaveBeenCalled();
  });

  it("5. a retired or unknown program is notFound and nothing is saved", async () => {
    const { deps, db } = makeDeps({ active: false });
    expect(await submitReport(deps, valid, HASH, NOW)).toEqual({ ok: false, notFound: true });
    expect(db.programIsActive).toHaveBeenCalledWith("prog_1");
    expect(db.create).not.toHaveBeenCalled();
  });
});

describe("submitReport: 24-hour duplicate check (same program + same submitter)", () => {
  it("6. blocks a second report 1 minute later", async () => {
    const { deps, db } = makeDeps({ existing: [{ programId: "prog_1", hash: HASH, at: new Date(NOW.getTime() - 60_000) }] });
    expect(await submitReport(deps, valid, HASH, NOW)).toEqual({ ok: false, duplicate: true });
    expect(db.lastSubmittedAt).toHaveBeenCalledWith("prog_1", HASH);
    expect(db.create).not.toHaveBeenCalled();
  });

  it("7. blocks at 23h59m", async () => {
    const at = new Date(NOW.getTime() - 24 * HOUR + 60_000);
    const { deps, db } = makeDeps({ existing: [{ programId: "prog_1", hash: HASH, at }] });
    expect(await submitReport(deps, valid, HASH, NOW)).toEqual({ ok: false, duplicate: true });
    expect(db.create).not.toHaveBeenCalled();
  });

  it("8. allows at exactly 24h", async () => {
    const at = new Date(NOW.getTime() - 24 * HOUR);
    const { deps, db } = makeDeps({ existing: [{ programId: "prog_1", hash: HASH, at }] });
    expect(await submitReport(deps, valid, HASH, NOW)).toMatchObject({ ok: true });
    expect(db.create).toHaveBeenCalledTimes(1);
  });

  it("9. blocks when the earlier report's time is in the future (clock skew), never allowing a bypass", async () => {
    const at = new Date(NOW.getTime() + HOUR);
    const { deps, db } = makeDeps({ existing: [{ programId: "prog_1", hash: HASH, at }] });
    expect(await submitReport(deps, valid, HASH, NOW)).toEqual({ ok: false, duplicate: true });
    expect(db.create).not.toHaveBeenCalled();
  });

  it("10. the same submitter can report on a different program", async () => {
    const { deps } = makeDeps({ existing: [{ programId: "prog_2", hash: HASH, at: NOW }] });
    expect(await submitReport(deps, valid, HASH, NOW)).toMatchObject({ ok: true });
  });

  it("11. a different submitter can report on the same program", async () => {
    const { deps } = makeDeps({ existing: [{ programId: "prog_1", hash: OTHER_HASH, at: NOW }] });
    expect(await submitReport(deps, valid, HASH, NOW)).toMatchObject({ ok: true });
  });

  it("12. the duplicate check uses the trimmed program id", async () => {
    const { deps, db } = makeDeps({ existing: [{ programId: "prog_1", hash: HASH, at: NOW }] });
    expect(await submitReport(deps, { ...valid, programId: " prog_1 " }, HASH, NOW)).toEqual({
      ok: false,
      duplicate: true,
    });
    expect(db.create).not.toHaveBeenCalled();
  });
});
