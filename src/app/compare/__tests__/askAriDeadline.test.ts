// U31c: one 24 s deadline for all of askAriAction. Each step is hung in turn; the visitor still gets an answer by 24 s.
// Everything outside the action is mocked: no database, no Clerk, no model calls.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AriClient, AriRequest } from "@/lib/ari/askAri";
import { toAriInput } from "@/lib/ari/ariInput";
import { fallbackAnswer } from "@/lib/ari/fallbackAnswer";
import { parseTapAnswers } from "@/lib/ari/tapAnswers";
import { DEMO_IDS, seedComparison, seedProjection } from "@/lib/__tests__/ariFixtures";

const never = <T,>() => new Promise<T>(() => {});
const OK_LOAD = {
  kind: "ok",
  comparison: seedComparison(DEMO_IDS),
  projection: seedProjection(DEMO_IDS),
  missingCount: 0,
  extraCount: 0,
};

const h = vi.hoisted(() => ({
  load: vi.fn(),
  auth: vi.fn(),
  create: vi.fn(),
  count: vi.fn(),
  update: vi.fn(),
  complete: vi.fn(),
  afterTasks: [] as (() => unknown)[],
}));

vi.mock("@clerk/nextjs/server", () => ({ auth: () => h.auth() }));
vi.mock("next/server", () => ({ after: (task: () => unknown) => void h.afterTasks.push(task) }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    ariAsk: {
      create: (a: unknown) => h.create(a),
      count: (a: unknown) => h.count(a),
      update: (a: unknown) => h.update(a),
    },
  },
}));
vi.mock("@/lib/loadComparison", () => ({ loadComparison: () => h.load() }));
// The real askAri runs, with a stand-in model client.
vi.mock("@/lib/ari/anthropicClient", () => ({
  createAriClient: (): AriClient => ({ complete: (req: AriRequest) => h.complete(req) }),
}));

import { askAriAction } from "@/app/compare/actions";
import { ACTION_DEADLINE_MS } from "@/lib/ari/actionDeadline";

const LOAD_FAILED = "Ari couldn't load this comparison. Refresh the page and try again.";

function form(): FormData {
  const f = new FormData();
  f.set("ids", DEMO_IDS.join(","));
  f.set("note", "ZEBRAFISH private note");
  return f;
}

// Starts the action and reports whether it has settled, so a test can check the exact moment.
function start() {
  const run = { settled: false, state: undefined as Awaited<ReturnType<typeof askAriAction>> | undefined };
  const promise = askAriAction(null, form()).then((s) => {
    run.settled = true;
    run.state = s;
    return s;
  });
  return { run, promise };
}

async function expectSettledAt(run: { settled: boolean }, ms: number) {
  await vi.advanceTimersByTimeAsync(ms - 1);
  expect(run.settled, `settled before ${ms} ms`).toBe(false);
  await vi.advanceTimersByTimeAsync(1);
  expect(run.settled, `not settled at ${ms} ms`).toBe(true);
}

let warn: ReturnType<typeof vi.spyOn>;
const logged = () => warn.mock.calls.map((c: unknown[]) => String(c[0]));

beforeEach(() => {
  vi.useFakeTimers();
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  h.afterTasks.length = 0;
  h.load.mockReset().mockResolvedValue(OK_LOAD);
  h.auth.mockReset().mockResolvedValue({ userId: "user_testPlain9" });
  h.create.mockReset().mockResolvedValue({ id: "ask-1" });
  h.count.mockReset().mockResolvedValue(0);
  h.update.mockReset().mockResolvedValue({});
  h.complete.mockReset().mockResolvedValue("not an answer");
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("askAriAction: 24 s deadline", () => {
  it("the deadline is 24 s", () => {
    expect(ACTION_DEADLINE_MS).toBe(24_000);
  });

  it("a normal answer is unchanged: Ari's take, live, limit 10, at once; the relabel runs after the answer", async () => {
    const input = toAriInput(OK_LOAD.comparison, OK_LOAD.projection, parseTapAnswers(form()));
    h.complete.mockResolvedValue(JSON.stringify(fallbackAnswer(input))); // a valid answer built from the same facts
    const { run } = start();
    await vi.advanceTimersByTimeAsync(0);

    expect(run.settled).toBe(true);
    expect(run.state).toMatchObject({ ok: true, access: "live", dailyLimit: 10, result: { source: "ari" } });
    expect(h.complete).toHaveBeenCalledTimes(1);
    expect(logged()).toEqual([]);
    for (const task of h.afterTasks) await task();
    expect(h.update).toHaveBeenCalledWith({ where: { id: "ask-1" }, data: { source: "ari" } });
  });

  it("load hangs → LOAD_FAILED at 24 s, no reserve, no Ari call, log names the step", async () => {
    h.load.mockReturnValue(never());
    const { run } = start();
    await expectSettledAt(run, 24_000);

    expect(run.state).toEqual({ ok: false, message: LOAD_FAILED });
    expect(h.create).not.toHaveBeenCalled();
    expect(h.complete).not.toHaveBeenCalled();
    expect(logged()).toEqual(["[ari] action_deadline:load"]);
  });

  it("auth hangs → backup at 24 s; when auth finishes later, no reserve and no Ari call", async () => {
    let finishAuth!: (v: { userId: string }) => void;
    h.auth.mockReturnValue(new Promise((resolve) => (finishAuth = resolve)));
    const { run } = start();
    await expectSettledAt(run, 24_000);

    expect(run.state).toMatchObject({ ok: true, result: { source: "backup" } });
    expect(logged()).toEqual(["[ari] backup answer: action_deadline:auth"]);

    finishAuth({ userId: "user_testPlain9" });
    await vi.advanceTimersByTimeAsync(30_000);
    expect(h.create).not.toHaveBeenCalled();
    expect(h.complete).not.toHaveBeenCalled();
  });

  it("reserve hangs → backup at 24 s; when it finishes later, no count and no Ari call; the ask still counts", async () => {
    let finishCreate!: (v: { id: string }) => void;
    h.create.mockReturnValue(new Promise((resolve) => (finishCreate = resolve)));
    const { run } = start();
    await expectSettledAt(run, 24_000);

    expect(run.state).toMatchObject({ ok: true, result: { source: "backup" } });
    expect(logged()).toEqual(["[ari] backup answer: action_deadline:reserve"]);

    finishCreate({ id: "ask-1" });
    await vi.advanceTimersByTimeAsync(30_000);
    for (const task of h.afterTasks) await task();
    expect(h.count).not.toHaveBeenCalled();
    expect(h.complete).not.toHaveBeenCalled();
    expect(h.update).not.toHaveBeenCalledWith(expect.objectContaining({ data: { source: "quick" } })); // never un-charged
  });

  it("count hangs → backup at 24 s, no Ari call; the reserved ask still counts (relabelled backup after the answer)", async () => {
    let finishCount!: (n: number) => void;
    h.count.mockReturnValue(new Promise((resolve) => (finishCount = resolve)));
    const { run } = start();
    await expectSettledAt(run, 24_000);

    expect(run.state).toMatchObject({ ok: true, result: { source: "backup" } });
    expect(logged()).toEqual(["[ari] backup answer: action_deadline:count"]);
    expect(h.update).not.toHaveBeenCalled(); // the answer never waits for a write

    finishCount(0);
    await vi.advanceTimersByTimeAsync(30_000);
    for (const task of h.afterTasks) await task();
    expect(h.complete).not.toHaveBeenCalled();
    expect(h.update).toHaveBeenCalledTimes(1);
    expect(h.update).toHaveBeenCalledWith({ where: { id: "ask-1" }, data: { source: "backup" } });
  });

  it("Ari hangs after 10 s of slow DB → Ari gets the 14 s left, backup at 24 s, the call is aborted", async () => {
    h.load.mockImplementation(() => new Promise((resolve) => setTimeout(() => resolve(OK_LOAD), 10_000)));
    h.complete.mockReturnValue(never());
    const { run } = start();
    await expectSettledAt(run, 24_000);

    expect(run.state).toMatchObject({ ok: true, result: { source: "backup" } });
    expect(h.complete).toHaveBeenCalledTimes(1);
    expect((h.complete.mock.calls[0][0] as AriRequest).signal.aborted).toBe(true);
  });

  it("Ari hangs with fast DB → backup at Ari's own 20 s, not later", async () => {
    h.complete.mockReturnValue(never());
    const { run } = start();
    await expectSettledAt(run, 20_000);
    expect(run.state).toMatchObject({ ok: true, result: { source: "backup" } });
  });

  it("the time left at 24 s is never handed to Ari: a step that finishes at 23.999 s still can't push past 24 s", async () => {
    h.count.mockImplementation(() => new Promise((resolve) => setTimeout(() => resolve(0), 23_999)));
    h.complete.mockReturnValue(never());
    const { run } = start();
    await expectSettledAt(run, 24_000);
    expect(run.state).toMatchObject({ ok: true, result: { source: "backup" } });
  });

  it("relabel hangs → the answer still arrives at once; the write runs in after()", async () => {
    h.update.mockReturnValue(never());
    h.complete.mockResolvedValue(JSON.stringify({ not: "checked here" }));
    const { run } = start();
    await vi.advanceTimersByTimeAsync(0);

    expect(run.settled).toBe(true);
    expect(h.update).not.toHaveBeenCalled();
    expect(h.afterTasks).toHaveLength(1);
    void h.afterTasks[0]();
    expect(h.update).toHaveBeenCalledWith({ where: { id: "ask-1" }, data: { source: "backup" } });
  });

  it("over the daily limit: the un-charge write also runs in after(), never before the answer", async () => {
    h.count.mockResolvedValue(10);
    h.update.mockReturnValue(never());
    const { run } = start();
    await vi.advanceTimersByTimeAsync(0);

    expect(run.state).toMatchObject({ ok: true, access: "over_limit", result: { source: "quick" } });
    expect(h.update).not.toHaveBeenCalled();
    void h.afterTasks[0]();
    expect(h.update).toHaveBeenCalledWith({ where: { id: "ask-1" }, data: { source: "quick" } });
  });

  it("logs never include the note, ids or error text", async () => {
    h.count.mockReturnValue(never());
    const { run } = start();
    await expectSettledAt(run, 24_000);
    const all = logged().join("\n");
    expect(all).not.toContain("ZEBRAFISH");
    expect(all).not.toContain("user_");
    expect(all).not.toContain("ask-1");
  });
});
