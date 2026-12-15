// The part of the layout viewport the on-screen keyboard covers (phones): innerHeight - (vv.height + vv.offsetTop). Pure, so it can be tested
// without a keyboard. The sheet's bottom is pinned to exactly this, so no page content shows between the sheet and the keyboard.
export type VV = { height: number; offsetTop: number };
export function keyboardInset(layoutHeight: number, vv: VV | null): number {
  if (!vv) return 0;
  const covered = layoutHeight - (vv.height + vv.offsetTop);
  return covered > 40 ? Math.round(covered) : 0; // under 40 px is browser chrome moving, not a keyboard
}

// Follows the visual viewport: tells `onChange` the inset now and on every resize and scroll of it. Returns the unsubscribe.
export function watchKeyboard(win: { innerHeight: number }, vv: (VV & EventTarget) | null, onChange: (inset: number) => void): () => void {
  if (!vv) return () => {};
  const update = () => onChange(keyboardInset(win.innerHeight, vv));
  update();
  vv.addEventListener("resize", update);
  vv.addEventListener("scroll", update);
  return () => {
    vv.removeEventListener("resize", update);
    vv.removeEventListener("scroll", update);
  };
}
