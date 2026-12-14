// True when any visible page text (outside Ari's own spark and sheet) touches the box. Used so the hello never covers content.
export function textUnder(box: DOMRect): boolean {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    if (!el || !n.textContent?.trim() || el.closest(".ari-copilot, .sr-only, script, style, noscript")) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none" || Number(cs.opacity) === 0) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    for (const r of range.getClientRects()) {
      if (r.width < 1 || r.height < 1 || r.bottom < 0 || r.top > window.innerHeight) continue;
      if (r.left < box.right && r.right > box.left && r.top < box.bottom && r.bottom > box.top) return true;
    }
  }
  return false;
}
