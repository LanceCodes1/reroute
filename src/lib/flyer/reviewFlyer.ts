import { isNavigator } from "@/lib/isNavigator";
import { isDemoProgram } from "@/lib/demoProps";

// Flyer Drop v2: a navigator decides a participant's pending flyer. Approve = live (active); reject = retired, never
// deleted. Only pending flyers change. Self-approval never counts; rejecting your own is allowed (a withdraw).
export const OWN_FLYER_LINE = "You sent this one. Another navigator has to approve it.";

export type FlyerDecision = "approve" | "reject";
type Target = "active" | "retired";

export type FlyerReviewDeps = {
  // Current caller from Clerk (user id + publicMetadata), or null when signed out.
  getCaller: () => Promise<{ userId: string; metadata: unknown } | null>;
  db: {
    // One conditional write (see decideWhere). Returns rows changed, 0 or 1.
    decide: (id: string, to: Target, callerId: string) => Promise<number>;
    findStatus: (id: string) => Promise<{ status: string; submittedBy: string | null } | null>;
  };
};

export type FlyerReviewResult =
  | { ok: true; decision: FlyerDecision }
  | { ok: false; forbidden: true }
  | { ok: false; error: "decision" }
  | { ok: false; notPending: true }
  | { ok: false; ownSubmission: true }
  | { ok: false; demo: true };

// The filter for the one write. Pending only. Approving also needs a sender who isn't the caller; a null sender is
// spelled out, because in SQL "submittedBy <> x" is not true for NULL.
export function decideWhere(id: string, to: Target, callerId: string) {
  if (to === "retired") return { id, status: "pending" as const };
  return { id, status: "pending" as const, OR: [{ submittedBy: null }, { submittedBy: { not: callerId } }] };
}

// Role first (any Clerk failure means refuse), then the decision word, then one conditional write. If nothing
// changed, say why without writing anything.
export async function reviewFlyer(deps: FlyerReviewDeps, id: string, decision: string): Promise<FlyerReviewResult> {
  let callerId: string;
  try {
    const caller = await deps.getCaller();
    if (!caller || !caller.userId || !isNavigator(caller.metadata)) return { ok: false, forbidden: true };
    callerId = caller.userId;
  } catch {
    return { ok: false, forbidden: true };
  }
  if (decision !== "approve" && decision !== "reject") return { ok: false, error: "decision" };
  const programId = typeof id === "string" ? id.trim() : "";
  if (!programId) return { ok: false, notPending: true };
  if (isDemoProgram(programId)) return { ok: false, demo: true }; // Demo Day prop: never written, whatever the decision

  const to: Target = decision === "approve" ? "active" : "retired";
  if ((await deps.db.decide(programId, to, callerId)) === 1) return { ok: true, decision };
  const row = await deps.db.findStatus(programId);
  if (row?.status === "pending" && to === "active" && row.submittedBy === callerId) return { ok: false, ownSubmission: true };
  return { ok: false, notPending: true };
}
