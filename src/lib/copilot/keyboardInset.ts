// The part of the layout viewport the on-screen keyboard covers (phones). Pure, so it can be tested without a keyboard.
export function keyboardInset(layoutHeight: number, vv: { height: number; offsetTop: number } | null): number {
  if (!vv) return 0;
  const covered = layoutHeight - vv.height - vv.offsetTop;
  return covered > 40 ? Math.round(covered) : 0; // under 40 px is browser chrome moving, not a keyboard
}
