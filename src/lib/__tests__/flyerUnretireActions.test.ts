import { beforeEach, describe, expect, it, vi } from "vitest";

// Flyer Drop v2 back door (Lance, Dec 10), at the real server actions: Clerk and Prisma are stand-ins that record
// every call and its arguments. The sender of a rejected flyer can't un-retire it, and an edit never writes status,
// sender or verification, whatever the form posts.

const state = vi.hoisted(() => ({
  calls: [] as { op: string; args: unknown }[],
  row: { status: "retired", submittedBy: "user_stand_in" as string | null },
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: async () => ({ userId: "user_stand_in" }),
  currentUser: async () => ({ id: "user_stand_in", publicMetadata: { role: "navigator" }, unsafeMetadata: {} }),
}));

// Applies the un-retire filter's sender rule, like the database would.
vi.mock("@/lib/prisma", () => ({
  prisma: {
    program: {
      count: async (args: unknown) => (state.calls.push({ op: "program.count", args }), 1),
      update: async (args: unknown) => (state.calls.push({ op: "program.update", args }), { id: "f1" }),
      updateMany: async (args: { where: { status: string; OR: ({ submittedBy: null } | { submittedBy: { not: string } })[] } }) => {
        state.calls.push({ op: "program.updateMany", args });
        const r = state.row;
        const senderOk = args.where.OR.some((c) =>
          c.submittedBy === null ? r.submittedBy === null : r.submittedBy !== null && r.submittedBy !== c.submittedBy.not,
        );
        return { count: r.status === args.where.status && senderOk ? 1 : 0 };
      },
      findUnique: async (args: unknown) => (state.calls.push({ op: "program.findUnique", args }), state.row),
    },
  },
}));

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

async function whereTo(run: () => Promise<unknown>): Promise<string | undefined> {
  try {
    await run();
  } catch (e) {
    if (e instanceof Redirect) return e.url;
    throw e;
  }
  return undefined;
}

const confirm = () => {
  const fd = new FormData();
  fd.append("confirm", "yes");
  return fd;
};

beforeEach(() => {
  state.calls = [];
  state.row = { status: "retired", submittedBy: "user_stand_in" };
});

describe("Un-retire on your own rejected flyer (server action)", () => {
  it("is refused with the own-flyer line, and the only write is the conditional one that changed nothing", async () => {
    expect(await whereTo(() => actions.unretireProgramAction("f1", confirm()))).toBe("/navigator?saved=flyer_own");
    const writes = state.calls.filter((c) => c.op === "program.update" || c.op === "program.updateMany");
    expect(writes.map((c) => c.op)).toEqual(["program.updateMany"]);
    expect(writes[0].args).toMatchObject({ where: { id: "f1", status: "retired" }, data: { status: "active" } });
  });

  it("works for a flyer someone else sent", async () => {
    state.row = { status: "retired", submittedBy: "user_participant" };
    expect(await whereTo(() => actions.unretireProgramAction("f1", confirm()))).toBe("/navigator?saved=unretired");
  });

  it("a program that isn't retired still shows the plain failure line (no own-flyer wording)", async () => {
    state.row = { status: "pending", submittedBy: "user_stand_in" };
    expect(await whereTo(() => actions.unretireProgramAction("f1", confirm()))).toBe("/navigator?saved=failed");
  });
});

describe("Edit (server action) never writes status, sender or verification", () => {
  it("a form that posts status=active, an empty submittedBy and VERIFIED changes only program fields", async () => {
    const fd = new FormData();
    const fields: Record<string, string> = {
      name: "Sample flyer program (edited)",
      orgName: "Sample Org",
      payType: "not_specified",
      status: "active",
      submittedBy: "",
      verificationStatus: "VERIFIED",
      lastConfirmedAt: "2026-12-10T00:00:00Z",
    };
    for (const [k, v] of Object.entries(fields)) fd.append(k, v);
    expect(await whereTo(() => actions.updateProgramAction("f1", null, fd))).toBe("/navigator?saved=updated");
    const update = state.calls.find((c) => c.op === "program.update")!.args as { where: unknown; data: Record<string, unknown> };
    expect(update.where).toEqual({ id: "f1" });
    expect(update.data.name).toBe("Sample flyer program (edited)");
    for (const key of ["status", "submittedBy", "verificationStatus", "lastConfirmedAt", "isSample", "id"]) expect(update.data).not.toHaveProperty(key);
  });
});
