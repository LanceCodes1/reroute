import { beforeEach, describe, expect, it, vi } from "vitest";

// Flyer Drop v2: the real exported actions, called directly (as a forged POST would), with Clerk and Prisma as
// stand-ins. Refusals make zero database calls; an allowed caller reaches exactly the expected write.
type Caller = { kind: "user"; publicMetadata: unknown } | { kind: "signed_out" } | { kind: "auth_throws" };

const state = vi.hoisted(() => ({
  caller: { kind: "signed_out" } as Caller,
  calls: [] as { op: string; args: unknown }[],
  counts: { waiting: 0, sent: 0 },
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: async () => {
    if (state.caller.kind === "auth_throws") throw new Error("Clerk down");
    return { userId: state.caller.kind === "signed_out" ? null : "user_caller" };
  },
  currentUser: async () => (state.caller.kind === "user" ? { id: "user_caller", publicMetadata: state.caller.publicMetadata } : null),
}));

vi.mock("@/lib/prisma", () => {
  const program = new Proxy(
    {},
    {
      get: (_t, method: string) => async (args: { where?: { status?: string } }) => {
        state.calls.push({ op: `program.${method}`, args });
        if (method === "count") return args?.where?.status === "pending" ? state.counts.waiting : state.counts.sent;
        if (method === "updateMany") return { count: 1 };
        return { id: "new-id", status: "pending", submittedBy: "user_other" };
      },
    },
  );
  return { prisma: { program } };
});

class Redirect extends Error {
  constructor(public url: string) {
    super(url);
  }
}
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Redirect(url);
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));

import * as navigatorFlyer from "@/app/navigator/flyerActions";
import * as participant from "@/app/flyer-drop/actions";

async function outcome(run: () => Promise<unknown>) {
  try {
    return { returned: await run() };
  } catch (e) {
    if (e instanceof Redirect) return { redirect: e.url };
    throw e;
  }
}
const yes = () => {
  const fd = new FormData();
  fd.append("confirm", "yes");
  return fd;
};
const writes = () => state.calls.filter((c) => /\.(create|update|updateMany|upsert|delete|deleteMany)$/.test(c.op));

beforeEach(() => {
  state.calls = [];
  state.counts = { waiting: 0, sent: 0 };
  vi.unstubAllEnvs();
});

describe("navigator: approve and reject a pending flyer", () => {
  it("1. the file exports only these actions (a new one must be added here)", () => {
    expect(Object.keys(navigatorFlyer).sort()).toEqual(["approveFlyerAction", "rejectFlyerAction"]);
  });

  for (const [who, caller] of [
    ["signed out", { kind: "signed_out" }],
    ["Clerk throws", { kind: "auth_throws" }],
    ["no role", { kind: "user", publicMetadata: {} }],
    ["wrong role", { kind: "user", publicMetadata: { role: "Navigator" } }],
  ] as [string, Caller][]) {
    it(`2. ${who}: refused with zero database calls`, async () => {
      state.caller = caller;
      for (const run of [() => navigatorFlyer.approveFlyerAction("p1", yes()), () => navigatorFlyer.rejectFlyerAction("p1", yes())]) {
        expect(await outcome(run)).toEqual({ redirect: "/navigator?saved=failed" });
      }
      expect(state.calls).toEqual([]);
    });
  }

  it("3. without the Yes step: nothing happens, even for a navigator", async () => {
    state.caller = { kind: "user", publicMetadata: { role: "navigator" } };
    expect(await outcome(() => navigatorFlyer.approveFlyerAction("p1", new FormData()))).toEqual({ redirect: "/navigator?saved=unconfirmed" });
    expect(state.calls).toEqual([]);
  });

  it("4. a navigator's approve is one conditional write to active (pending only, never their own)", async () => {
    state.caller = { kind: "user", publicMetadata: { role: "navigator" } };
    expect(await outcome(() => navigatorFlyer.approveFlyerAction("p1", yes()))).toEqual({ redirect: "/navigator?saved=flyer_approved" });
    expect(writes()).toEqual([
      {
        op: "program.updateMany",
        args: { where: { id: "p1", status: "pending", OR: [{ submittedBy: null }, { submittedBy: { not: "user_caller" } }] }, data: { status: "active" } },
      },
    ]);
  });

  it("5. a navigator's reject is one conditional write to retired (never a delete)", async () => {
    state.caller = { kind: "user", publicMetadata: { role: "navigator" } };
    expect(await outcome(() => navigatorFlyer.rejectFlyerAction("p1", yes()))).toEqual({ redirect: "/navigator?saved=flyer_rejected" });
    expect(writes()).toEqual([{ op: "program.updateMany", args: { where: { id: "p1", status: "pending" }, data: { status: "retired" } } }]);
  });
});

describe("participant: send a reviewed draft", () => {
  const draft = () => {
    const fd = new FormData();
    for (const [k, v] of Object.entries({
      name: "Harbor Lights Apprenticeship",
      orgName: "Harbor Lights (sample)",
      payType: "not_specified",
      status: "active",
      submittedBy: "user_someone_else",
      conditionsStatus: "confirmed",
    }))
      fd.append(k, v);
    return fd;
  };

  it("6. the file exports only the send action", () => {
    expect(Object.keys(participant).sort()).toEqual(["sendFlyerAction"]);
  });

  it("7. signed out (or Clerk failing): refused, zero database calls", async () => {
    for (const caller of [{ kind: "signed_out" }, { kind: "auth_throws" }] as Caller[]) {
      state.caller = caller;
      const r = (await outcome(() => participant.sendFlyerAction(null, draft()))) as { returned: { message: string } };
      expect(r.returned.message).toBe("Sign in to send a flyer.");
    }
    expect(state.calls).toEqual([]);
  });

  it("8. either off switch: refused, zero database calls", async () => {
    state.caller = { kind: "user", publicMetadata: {} };
    for (const name of ["FLYER_DROP_PARTICIPANTS_DISABLED", "FLYER_DROP_DISABLED"]) {
      vi.stubEnv(name, "1");
      const r = (await outcome(() => participant.sendFlyerAction(null, draft()))) as { returned: { message: string } };
      expect(r.returned.message).toBe("Flyer Drop is off right now.");
      vi.unstubAllEnvs();
    }
    expect(state.calls).toEqual([]);
  });

  it("9. a signed-in person's send creates one pending program, sender and conditions set by the server", async () => {
    state.caller = { kind: "user", publicMetadata: {} };
    state.counts.sent = 1;
    expect(await outcome(() => participant.sendFlyerAction(null, draft()))).toEqual({ redirect: "/flyer-drop?sent=1" });
    const w = writes();
    expect(w).toHaveLength(1);
    expect(w[0].op).toBe("program.create");
    expect((w[0].args as { data: Record<string, unknown> }).data).toMatchObject({
      status: "pending",
      submittedBy: "user_caller",
      conditionsStatus: "unknown",
      verificationStatus: "UNVERIFIED",
      lastConfirmedAt: null,
    });
  });

  it("10. one waiting: a second send is refused with no write", async () => {
    state.caller = { kind: "user", publicMetadata: {} };
    state.counts.waiting = 1;
    const r = (await outcome(() => participant.sendFlyerAction(null, draft()))) as { returned: { message: string } };
    expect(r.returned.message).toMatch(/already have a flyer waiting/);
    expect(writes()).toEqual([]);
  });
});
