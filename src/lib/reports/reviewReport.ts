import { isNavigator } from "@/lib/isNavigator";
import { isDemoReport } from "@/lib/demoProps";

export type ReviewDecision = "approved" | "rejected";

export type ReviewData = {
  status: ReviewDecision;
  reviewedAt: Date;
  reviewedBy: string;
  rejectionReason: string | null;
};

export type ReviewDeps = {
  // Current caller from Clerk (userId + publicMetadata), or null when signed out.
  getCaller: () => Promise<{ userId: string; metadata: unknown } | null>;
  db: {
    // Updates only while the report is still pending; returns how many rows changed (0 or 1).
    reviewPending: (id: string, data: ReviewData) => Promise<number>;
  };
};

export type ReviewResult =
  | { ok: true; status: ReviewDecision }
  | { ok: false; forbidden: true }
  | { ok: false; error: "decision" | "reason" }
  | { ok: false; notPending: true }
  | { ok: false; demo: true };

export const MAX_REASON_LENGTH = 500;

export async function reviewReport(
  deps: ReviewDeps,
  id: string,
  decision: string,
  reason: string | null | undefined,
  now: Date,
): Promise<ReviewResult> {
  // Role check first, before validation or any DB access; any Clerk failure means refuse.
  let reviewedBy: string;
  try {
    const caller = await deps.getCaller();
    if (!caller || !caller.userId || !isNavigator(caller.metadata)) return { ok: false, forbidden: true };
    reviewedBy = caller.userId;
  } catch {
    return { ok: false, forbidden: true };
  }

  if (decision !== "approved" && decision !== "rejected") return { ok: false, error: "decision" };

  const trimmed = typeof reason === "string" ? reason.trim() : "";
  if (trimmed.length > MAX_REASON_LENGTH) return { ok: false, error: "reason" };
  // A reason is only kept on rejection; blank reads as none.
  const rejectionReason = decision === "rejected" && trimmed ? trimmed : null;

  const reportId = typeof id === "string" ? id.trim() : "";
  if (!reportId) return { ok: false, notPending: true };
  if (isDemoReport(reportId)) return { ok: false, demo: true }; // Demo Day prop: stays pending, never written

  // Conditional update: only a still-pending report changes, so a decision can't be flipped later.
  const changed = await deps.db.reviewPending(reportId, {
    status: decision,
    reviewedAt: now,
    reviewedBy,
    rejectionReason,
  });
  return changed > 0 ? { ok: true, status: decision } : { ok: false, notPending: true };
}
