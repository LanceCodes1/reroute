import { describe, expect, it } from "vitest";
import { reviewFlyer, decideWhere, type FlyerReviewDeps } from "@/lib/flyer/reviewFlyer";
import { unretireProgram, unretireWhere, type LifecycleDeps } from "@/lib/programLifecycle";
import { updateProgram, type ProgramDeps } from "@/lib/programActions";
import { formDataToRaw } from "@/lib/programFormValues";

// Flyer Drop v2 back door (Lance, Dec 10): a rejected participant flyer sits in Retired. Its sender, even a navigator,
// must not make it public through Un-retire, or by editing it and then un-retiring. Same rule as Approve.
// One in-memory table; every conditional write applies the real filter (unretireWhere / decideWhere), as SQL would.

type Row = { id: string; status: string; submittedBy: string | null; name: string; [k: string]: unknown };
type Where = { id: string; status: string; OR?: ({ submittedBy: null } | { submittedBy: { not: string } })[] };

// SQL semantics: "submittedBy <> x" is not true for NULL, so only the spelled-out null branch matches a null sender.
function matches(row: Row, where: Where): boolean {
  if (row.id !== where.id || row.status !== where.status) return false;
  if (!where.OR) return true;
  return where.OR.some((c) =>
    c.submittedBy === null ? row.submittedBy === null : row.submittedBy !== null && row.submittedBy !== c.submittedBy.not,
  );
}

const SENDER = "user_sender_navigator";
const OTHER = "user_other_navigator";
const NAV = { role: "navigator" };

function world() {
  const table = new Map<string, Row>([["f1", { id: "f1", status: "pending", submittedBy: SENDER, name: "Sample flyer program" }]]);
  const conditional = (where: Where, to: string) => {
    const row = table.get(where.id);
    if (!row || !matches(row, where)) return 0;
    row.status = to;
    return 1;
  };
  const findStatus = async (id: string) => {
    const r = table.get(id);
    return r ? { status: r.status, submittedBy: r.submittedBy } : null;
  };
  const as = (userId: string) => {
    const review: FlyerReviewDeps = {
      getCaller: async () => ({ userId, metadata: NAV }),
      db: { decide: async (id, to, callerId) => conditional(decideWhere(id, to, callerId), to), findStatus },
    };
    const lifecycle: LifecycleDeps = {
      getMetadata: async () => NAV,
      getUserId: async () => userId,
      db: {
        exists: async (id) => table.has(id),
        setStatus: async (id, status) => void (table.get(id)!.status = status),
        setConfirmedAt: async () => undefined,
        activateRetired: async (id, callerId) => conditional(unretireWhere(id, callerId), "active"),
        findStatus,
      },
    };
    // Like the real edit: the validated form data is written over the row, nothing else.
    const edit: ProgramDeps = {
      getMetadata: async () => NAV,
      db: {
        create: async () => ({ id: "new" }),
        update: async (id, data) => void Object.assign(table.get(id)!, data),
        exists: async (id) => table.has(id),
      },
    };
    return { review, lifecycle, edit };
  };
  return { table, as };
}

// A valid edit that also tries to set the status, clear the sender and verify itself through extra form fields.
function hostileEdit(): FormData {
  const fd = new FormData();
  const fields: Record<string, string> = {
    name: "Sample flyer program (edited)",
    orgName: "Sample Org",
    payType: "not_specified",
    status: "active",
    submittedBy: "",
    verificationStatus: "VERIFIED",
  };
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  return fd;
}

describe("a rejected flyer can't be made public by its own sender", () => {
  it("1. sender rejects (withdraw) → Retired; sender's Un-retire is refused and the row stays retired", async () => {
    const { table, as } = world();
    expect(await reviewFlyer(as(SENDER).review, "f1", "approve")).toEqual({ ok: false, ownSubmission: true });
    expect(await reviewFlyer(as(SENDER).review, "f1", "reject")).toEqual({ ok: true, decision: "reject" });
    expect(table.get("f1")!.status).toBe("retired");
    expect(await unretireProgram(as(SENDER).lifecycle, "f1")).toEqual({ ok: false, ownSubmission: true });
    expect(table.get("f1")!.status).toBe("retired");
  });

  it("2. edit, then Un-retire: the edit can't change status, sender or verification, so Un-retire is still refused", async () => {
    const { table, as } = world();
    await reviewFlyer(as(OTHER).review, "f1", "reject");
    expect(await updateProgram(as(SENDER).edit, "f1", formDataToRaw(hostileEdit()))).toEqual({ ok: true, id: "f1" });
    const row = table.get("f1")!;
    expect(row.name).toBe("Sample flyer program (edited)");
    expect(row.status).toBe("retired");
    expect(row.submittedBy).toBe(SENDER);
    expect(row.verificationStatus).toBeUndefined(); // never written by an edit
    expect(await unretireProgram(as(SENDER).lifecycle, "f1")).toEqual({ ok: false, ownSubmission: true });
    expect(row.status).toBe("retired");
  });

  it("3. Approve after a rejection does nothing for anyone (only pending flyers can be approved)", async () => {
    const { table, as } = world();
    await reviewFlyer(as(SENDER).review, "f1", "reject");
    expect(await reviewFlyer(as(SENDER).review, "f1", "approve")).toEqual({ ok: false, notPending: true });
    expect(await reviewFlyer(as(OTHER).review, "f1", "approve")).toEqual({ ok: false, notPending: true });
    expect(table.get("f1")!.status).toBe("retired");
  });

  it("4. another navigator can still Un-retire it (the same rule as Approve: someone other than the sender)", async () => {
    const { table, as } = world();
    await reviewFlyer(as(SENDER).review, "f1", "reject");
    expect(await unretireProgram(as(OTHER).lifecycle, "f1")).toEqual({ ok: true, id: "f1" });
    expect(table.get("f1")!.status).toBe("active");
  });

  it("5. a program with no sender (added by a navigator) still un-retires for any navigator (NULL handled)", async () => {
    const { table, as } = world();
    table.set("p2", { id: "p2", status: "retired", submittedBy: null, name: "Navigator-added" });
    expect(await unretireProgram(as(SENDER).lifecycle, "p2")).toEqual({ ok: true, id: "p2" });
    expect(table.get("p2")!.status).toBe("active");
  });

  it("6. the form parser keeps only program fields: status, submittedBy and verificationStatus never get through", () => {
    const raw = formDataToRaw(hostileEdit()) as Record<string, unknown>;
    for (const key of ["status", "submittedBy", "verificationStatus", "lastConfirmedAt", "isSample", "id"]) expect(raw).not.toHaveProperty(key);
  });
});
