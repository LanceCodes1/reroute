import type { VerificationCounts } from "@/lib/programOutcomes";

// "4 navigator-verified · 6 self-reported": strongest source first, zero parts omitted, "—" when none.
export function formatSourceLine(v: VerificationCounts | null): string {
  if (!v) return "—";
  const parts = [
    v.navigatorVerified > 0 ? `${v.navigatorVerified} navigator-verified` : null,
    v.orgConfirmed > 0 ? `${v.orgConfirmed} org-confirmed` : null,
    v.selfReported > 0 ? `${v.selfReported} self-reported` : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : "—";
}
