import { beforeEach, describe, expect, it, vi } from "vitest";

// U38: the real exported navigator actions, called directly (as a forged POST would), with Clerk and Prisma as
// stand-ins. Every refusal must show zero database calls; a navigator must reach the database stand-in.

type Caller =
  | { kind: "user"; publicMetadata: unknown; unsafeMetadata?: unknown }
  | { kind: "signed_out" }
  | { kind: "auth_throws" } // also what Clerk does when src/proxy.ts doesn't cover the path an action is posted to
  | { kind: "user_lookup_throws" };

const state = vi.hoisted(() => ({
  caller: { kind: "signed_out" } as Caller,
  calls: [] as string[], // every Prisma call, as "model.method"
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: async () => {
    const c = state.caller;
    if (c.kind === "auth_throws") throw new Error("Clerk: auth() was called but clerkMiddleware() was not detected");
    return { userId: c.kind === "signed_out" ? null : "user_stand_in" };
  },
  currentUser: async () => {
    const c = state.caller;
    if (c.kind === "user_lookup_throws") throw new Error("Clerk: user lookup failed");
    if (c.kind !== "user") return null;
    return { id: "user_stand_in", publicMetadata: c.publicMetadata, unsafeMetadata: c.unsafeMetadata ?? {} };
  },
}));

// Any model, any method: recorded, and answers as if the row exists and one row changed.
vi.mock("@/lib/prisma", () => {
  const model = (name: string) =>
    new Proxy(
      {},
      {
        get: (_t, method: string) => async () => {
          state.calls.push(`${name}.${method}`);
          if (method === "count") return 1;
          if (method === "updateMany") return { count: 1 };
          return { id: "stand-in-id" };
        },
      },
    );
  return { prisma: new Proxy({}, { get: (_t, name: string) => model(name) }) };
});

// redirect() throws in Next too; here it throws a marker so the test can read where it went.
class Redirect extends Error {
  constructor(public url: string) {
    super(`redirect ${url}`);
  }
}
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Redirect(url);
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));

import * as actions from "@/app/navigator/actions";

// Guard: a new exported action must be added here (and to the matrix below) or this file fails.
const KNOWN_ACTIONS = [
  "confirmProgramAction",
  "createProgramAction",
  "retireProgramAction",
  "reviewReportAction",
  "unretireProgramAction",
  "updateProgramAction",
];

const FORBIDDEN_MESSAGE = "You don't have Admin · Navigator access.";
const WRITE_METHODS = new Set(["create", "createMany", "update", "updateMany", "upsert", "delete", "deleteMany"]);

// A valid program, plus every way a caller might try to claim the role through the form.
function form(extra: Record<string, string> = {}): FormData {
  const fd = new FormData();
  const fields: Record<string, string> = {
    name: "TEST – Sample",
    orgName: "Sample Org",
    payType: "not_specified",
    role: "navigator",
    publicMetadata: JSON.stringify({ role: "navigator" }),
    unsafeMetadata: JSON.stringify({ role: "navigator" }),
    metadata: JSON.stringify({ role: "navigator" }),
    ...extra,
  };
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  return fd;
}

type Outcome = { returned?: unknown; redirect?: string };
async function call(run: () => Promise<unknown>): Promise<Outcome> {
  try {
    return { returned: await run() };
  } catch (err) {
    if (err instanceof Redirect) return { redirect: err.url };
    throw err;
  }
}

type ActionCase = {
  name: string;
  run: () => Promise<unknown>;
  refused: Outcome;
  allowed: Outcome;
  allowedWrite: string; // the Prisma write a navigator's call must reach
};

const ID = "stand-in-program";
const REPORT = "stand-in-report";

// Retire and un-retire send confirm=yes, so only the role check can stop them.
const ACTIONS: ActionCase[] = [
  {
    name: "add",
    run: () => actions.createProgramAction(null, form()),
    refused: { returned: expect.objectContaining({ message: FORBIDDEN_MESSAGE }) },
    allowed: { redirect: "/navigator?saved=created" },
    allowedWrite: "program.create",
  },
  {
    name: "edit",
    run: () => actions.updateProgramAction(ID, null, form()),
    refused: { returned: expect.objectContaining({ message: FORBIDDEN_MESSAGE }) },
    allowed: { redirect: "/navigator?saved=updated" },
    allowedWrite: "program.update",
  },
  {
    name: "confirm",
    run: () => actions.confirmProgramAction(ID),
    refused: { redirect: "/navigator?saved=failed" },
    allowed: { redirect: "/navigator?saved=confirmed" },
    allowedWrite: "program.update",
  },
  {
    name: "retire",
    run: () => actions.retireProgramAction(ID, form({ confirm: "yes" })),
    refused: { redirect: "/navigator?saved=failed" },
    allowed: { redirect: "/navigator?saved=retired" },
    allowedWrite: "program.update",
  },
  {
    name: "un-retire",
    run: () => actions.unretireProgramAction(ID, form({ confirm: "yes" })),
    refused: { redirect: "/navigator?saved=failed" },
    allowed: { redirect: "/navigator?saved=unretired" },
    // Changed Dec 9 (Flyer Drop v2, Lance approved): un-retire is one conditional write (retired only, never your own).
    allowedWrite: "program.updateMany",
  },
  {
    name: "approve",
    run: () => actions.reviewReportAction(REPORT, "approved", null, form()),
    refused: { returned: { message: FORBIDDEN_MESSAGE } },
    allowed: { redirect: "/navigator?saved=approved" },
    allowedWrite: "outcomeReport.updateMany",
  },
  {
    name: "reject",
    run: () => actions.reviewReportAction(REPORT, "rejected", null, form({ reason: "Sample reason" })),
    refused: { returned: { message: FORBIDDEN_MESSAGE } },
    allowed: { redirect: "/navigator?saved=rejected" },
    allowedWrite: "outcomeReport.updateMany",
  },
];

const REFUSED_CALLERS: { who: string; caller: Caller }[] = [
  { who: "regular signed-in user", caller: { kind: "user", publicMetadata: {} } },
  { who: "signed out", caller: { kind: "signed_out" } },
  { who: "Clerk auth() throws", caller: { kind: "auth_throws" } },
  { who: "Clerk user lookup throws", caller: { kind: "user_lookup_throws" } },
  { who: "role only in unsafeMetadata", caller: { kind: "user", publicMetadata: {}, unsafeMetadata: { role: "navigator" } } },
  { who: "wrong role value", caller: { kind: "user", publicMetadata: { role: "Navigator" } } },
  { who: "signed in, null metadata", caller: { kind: "user", publicMetadata: null } },
  { who: "role only on the prototype", caller: { kind: "user", publicMetadata: Object.create({ role: "navigator" }) } },
];

const writes = () => state.calls.filter((c) => WRITE_METHODS.has(c.split(".")[1]));

beforeEach(() => {
  state.calls = [];
  state.caller = { kind: "signed_out" };
});

describe("U38 guard: every exported navigator action is covered", () => {
  it("the module exports exactly the known actions", () => {
    expect(Object.keys(actions).sort()).toEqual(KNOWN_ACTIONS);
  });

  it("the matrix covers add, edit, confirm, retire, un-retire, approve and reject", () => {
    expect(ACTIONS.map((a) => a.name)).toEqual(["add", "edit", "confirm", "retire", "un-retire", "approve", "reject"]);
  });
});

describe.each(REFUSED_CALLERS)("U38 refused: $who", ({ caller }) => {
  it.each(ACTIONS)("$name → refused, 0 database calls", async (a) => {
    state.caller = caller;
    const outcome = await call(a.run);
    expect(outcome).toEqual(a.refused);
    expect(writes()).toEqual([]);
    expect(state.calls).toEqual([]); // not even a read: the role check runs first
  });
});

describe("U38 control: navigator", () => {
  it.each(ACTIONS)("$name → allowed, reaches the database stand-in", async (a) => {
    state.caller = { kind: "user", publicMetadata: { role: "navigator" } };
    const outcome = await call(a.run);
    expect(outcome).toEqual(a.allowed);
    expect(writes()).toEqual([a.allowedWrite]);
  });
});

describe("U38 tampered decision", () => {
  it.each(["pending", "approved ", "APPROVED", ""])("a navigator posting decision %j writes nothing", async (decision) => {
    state.caller = { kind: "user", publicMetadata: { role: "navigator" } };
    const outcome = await call(() => actions.reviewReportAction(REPORT, decision, null, form()));
    expect(outcome).toEqual({ returned: { message: "That action isn't allowed." } });
    expect(state.calls).toEqual([]);
  });
});
