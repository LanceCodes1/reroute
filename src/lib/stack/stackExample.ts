import type { SavedStack } from "@/lib/stack/stackStorage";

// U36 "Try an example": a neutral pair of real sample programs (both verified, both hourly pay, neither in the demo
// trio), never labeled best. Gold Coast Solar runs about 3 months, so Community Health Worker takes over at Month 4.
export const STACK_EXAMPLE: SavedStack = {
  a: { programId: "prog-gold-coast-solar", startMonth: 1 },
  b: { programId: "prog-chw-fellowship", startMonth: 4 },
};

// Offered only when both programs are available (active, with a projection); otherwise there is no example.
export function stackExample(available: string[]): SavedStack | null {
  return available.includes(STACK_EXAMPLE.a.programId) && available.includes(STACK_EXAMPLE.b.programId) ? STACK_EXAMPLE : null;
}
