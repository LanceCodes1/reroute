import type { SavedStack } from "@/lib/stack/stackStorage";

// U46 "Try an example" (Lance, Dec 8): CashOut Crew from Month 1 and Peer Support Specialist Scholarship from Month 2:
// the check now, plus training that can lead to a job. Never labeled best; the choice is theirs.
export const STACK_EXAMPLE: SavedStack = {
  a: { programId: "prog-cashout-crew", startMonth: 1 },
  b: { programId: "prog-peer-support", startMonth: 2 },
};

// Offered only when both programs are available (active, with a projection); otherwise there is no example.
export function stackExample(available: string[]): SavedStack | null {
  return available.includes(STACK_EXAMPLE.a.programId) && available.includes(STACK_EXAMPLE.b.programId) ? STACK_EXAMPLE : null;
}
