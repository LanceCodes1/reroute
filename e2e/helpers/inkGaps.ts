import type { Locator, Page } from "@playwright/test";

// Brand-fix (Dec 9): measure the lockup by its INK, not its boxes. Screenshot the lockup at 2x, find the columns that hold
// ink (pixels that differ from the header background), group them into runs (R mark, e, then "ro" merged, u, t, e), and
// return, in 2x pixels:
//  - gaps: empty columns between neighbouring runs (the plain left-to-right ink gap)
//  - clearance: the closest same-row distance between neighbouring runs. The R's bowl sits high and its leg sweeps away, so
//    this is the gap the eye actually reads; it is never smaller than `gaps`.
export type Ink = { runs: [number, number][]; gaps: number[]; clearance: number[]; bottoms: number[] };

export async function measureInk(page: Page, lockup: Locator): Promise<Ink> {
  const png = await lockup.screenshot({ animations: "disabled" });
  return page.evaluate(async (b64) => {
    const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
    const c = new OffscreenCanvas(img.width, img.height);
    const ctx = c.getContext("2d")!;
    ctx.drawImage(img, 0, 0);
    const { data, width, height } = ctx.getImageData(0, 0, img.width, img.height);
    const bg = [data[0], data[1], data[2]]; // top-left pixel is the header background
    const ink = (x: number, y: number) => {
      const i = (y * width + x) * 4;
      return Math.abs(data[i] - bg[0]) + Math.abs(data[i + 1] - bg[1]) + Math.abs(data[i + 2] - bg[2]) > 90;
    };
    const colInk = (x: number) => { for (let y = 0; y < height; y++) if (ink(x, y)) return true; return false; };
    const runs: [number, number][] = [];
    let start = -1;
    for (let x = 0; x <= width; x++) {
      const on = x < width && colInk(x);
      if (on && start < 0) start = x;
      if (!on && start >= 0) { runs.push([start, x - 1]); start = -1; }
    }
    const rightInk = (run: [number, number], y: number) => { for (let x = run[1]; x >= run[0]; x--) if (ink(x, y)) return x; return -1; };
    const leftInk = (run: [number, number], y: number) => { for (let x = run[0]; x <= run[1]; x++) if (ink(x, y)) return x; return -1; };
    const clearance = runs.slice(1).map((r, i) => {
      let best = Infinity;
      for (let y = 0; y < height; y++) {
        const a = rightInk(runs[i], y), b = leftInk(r, y);
        if (a >= 0 && b >= 0) best = Math.min(best, b - a - 1);
      }
      return best;
    });
    const bottoms = runs.slice(0, 2).map((r) => { for (let y = height - 1; y >= 0; y--) for (let x = r[0]; x <= r[1]; x++) if (ink(x, y)) return y; return -1; });
    return { runs, gaps: runs.slice(1).map((r, i) => r[0] - runs[i][1] - 1), clearance, bottoms };
  }, png.toString("base64"));
}
