import type { ProgramCard } from "@/lib/toProgramCard";

// U41 two flyers: CashOut Crew (quick cash) and Peer Support Specialist Scholarship (training, no cash), side by side.
// The cards come from landingPreview (formatPay, programOutcomes); a missing program is skipped, never invented.
export const FLYER_IDS = ["prog-cashout-crew", "prog-peer-support"] as const;
export const FLYER_COMPARE_HREF = `/compare?ids=${FLYER_IDS.join(",")}`;

export function flyerCards(cards: ProgramCard[]): ProgramCard[] {
  return FLYER_IDS.flatMap((id) => cards.filter((c) => c.id === id));
}
