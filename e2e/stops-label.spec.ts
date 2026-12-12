import { expect, test } from "@playwright/test";

// Dec 11 (Lance): the Compare chart's "Stops" row label reads "Where people stopped": one line, fully inside the chart
// (not cut off at the left edge), and it doesn't run into the money labels or the rotated "Earnings per month".
const TRIO = "/compare?ids=prog-cashout-crew,prog-night-aide,prog-peer-support";

for (const s of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test(`at ${s.width}: 'Where people stopped' sits on one line inside the chart`, async ({ page }) => {
    await page.setViewportSize(s);
    await page.goto(TRIO);
    const label = page.locator("svg text", { hasText: /^Where people stopped$/ }).filter({ visible: true }).first();
    await expect(label).toBeVisible();
    await expect(page.locator("svg text", { hasText: /^Stops$/ })).toHaveCount(0);
    const fit = await label.evaluate((t) => {
      const svg = (t as SVGTextElement).ownerSVGElement!;
      const a = t.getBoundingClientRect();
      const b = svg.getBoundingClientRect();
      const fs = parseFloat(getComputedStyle(t).fontSize);
      const others = [...svg.querySelectorAll("text")]
        .filter((o) => o !== t)
        .map((o) => o.getBoundingClientRect())
        .filter((r) => r.right > a.left && r.left < a.right && r.bottom > a.top && r.top < a.bottom);
      return { inside: a.left >= b.left - 0.5, oneLine: a.height < fs * 1.6, overlaps: others.length };
    });
    expect(fit).toEqual({ inside: true, oneLine: true, overlaps: 0 });
  });
}
