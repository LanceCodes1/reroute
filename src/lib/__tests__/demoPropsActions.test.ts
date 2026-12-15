import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Demo Day props (Lance, Dec 14): the real server actions, called as a navigator, with Clerk and Prisma as stand-ins.
// On a demo item nothing is written and the navigator gets the calm line; the buttons themselves are untouched.
const state = vi.hoisted(() => ({ calls: [] as string[] }));

vi.mock("@clerk/nextjs/server", () => ({
  auth: async () => ({ userId: "user_nav" }),
  currentUser: async () => ({ id: "user_nav", publicMetadata: { role: "navigator" }, unsafeMetadata: {} }),
}));
vi.mock("@/lib/prisma", () => {
  const model = (name: string) =>
    new Proxy(
      {},
      {
        get: (_t, method: string) => async () => {
          state.calls.push(`${name}.${method}`);
          if (method === "count") return 1;
          if (method === "updateMany") return { count: 1 };
          return { id: "stand-in-id", status: "pending", submittedBy: null };
        },
      },
    );
  return { prisma: new Proxy({}, { get: (_t, name: string) => model(name) }) };
});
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

import { approveFlyerAction, rejectFlyerAction } from "@/app/navigator/flyerActions";
import { retireProgramAction, reviewReportAction } from "@/app/navigator/actions";
import { DEMO_LINE } from "@/lib/demoProps";

const FLYER = "cmxmb5gbl000002mfvmw3nhss";
const yes = () => {
  const f = new FormData();
  f.set("confirm", "yes");
  return f;
};
const writes = () => state.calls.filter((c) => /\.(update|updateMany|create|delete|deleteMany|upsert)$/.test(c));
async function whereTo(run: () => Promise<unknown>): Promise<string> {
  try {
    await run();
  } catch (e) {
    if (e instanceof Redirect) return e.url;
    throw e;
  }
  return "(no redirect)";
}

beforeEach(() => {
  state.calls = [];
});

describe("navigator actions on demo items", () => {
  it("1. Approve and Reject on the demo flyer: no write, the calm demo line", async () => {
    expect(await whereTo(() => approveFlyerAction(FLYER, yes()))).toBe("/navigator?saved=demo_kept");
    expect(await whereTo(() => rejectFlyerAction(FLYER, yes()))).toBe("/navigator?saved=demo_kept");
    expect(writes()).toEqual([]);
  });

  it("2. Retire on the demo flyer: no write, the calm demo line", async () => {
    expect(await whereTo(() => retireProgramAction(FLYER, yes()))).toBe("/navigator?saved=demo_kept");
    expect(writes()).toEqual([]);
  });

  it("3. Approve and Reject on a demo report: no write, the calm line in the form", async () => {
    for (const id of ["rep-chair-07", "rep-chair-08", "rep-coastline-10"]) {
      for (const d of ["approved", "rejected"]) {
        expect(await reviewReportAction(id, d, null, new FormData())).toEqual({ message: DEMO_LINE });
      }
    }
    expect(writes()).toEqual([]);
  });

  it("4. other items still write as before", async () => {
    expect(await whereTo(() => approveFlyerAction("prog-other", yes()))).toBe("/navigator?saved=flyer_approved");
    expect(await whereTo(() => reviewReportAction("rep-other", "approved", null, new FormData()))).toBe("/navigator?saved=approved");
    expect(writes()).toEqual(["program.updateMany", "outcomeReport.updateMany"]);
  });

  it("5. the navigator page shows the calm line for demo_kept, in the calm (not error) style", () => {
    const page = readFileSync(join(process.cwd(), "src/app/navigator/page.tsx"), "utf8");
    expect(page).toMatch(/demo_kept:\s*DEMO_LINE/);
    expect(page).not.toMatch(/saved === "demo_kept"/); // not styled like "failed"
  });
});
