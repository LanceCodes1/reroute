import { describe, expect, it } from "vitest";
import { ARI_PAGE_HREF } from "@/lib/ariPage";
import { EXAMPLE_COMPARE_HREF } from "@/lib/siteLinks";
import { PHONE_ROAD, ROAD_STOPS, WIDE_ROAD, litCount, roadDrawn } from "@/lib/story/roadGeometry";

// U41 item 1, THE ROAD: one thick amber line through four stops, drawn as you scroll. Fixed viewBoxes (never measured),
// so the full line and every stop are in the first HTML; Motion only changes how much is drawn.
describe("the four stops", () => {
  it("Browse, Compare, Ask Ari, Choose your route, in order, with their words and links", () => {
    expect(ROAD_STOPS.map((s) => [s.label, s.text, s.href])).toEqual([
      ["Browse", "See what each program pays.", "/programs"],
      ["Compare", "Put two or three side by side.", EXAMPLE_COMPARE_HREF],
      // Changed Dec 8, 2026 (Lance: "/ari is live there now, so point every landing Ask Ari link to /ari"; Ask Ari link
      // checks approved): was the example comparison's #ask-ari, which main removed along with JumpToAri.
      ["Ask Ari", "Get the trade-offs in plain words.", ARI_PAGE_HREF],
      ["Choose your route", "See your money month by month.", "/stack"],
    ]);
  });
});

for (const [name, road] of [["wide", WIDE_ROAD], ["phone", PHONE_ROAD]] as const) {
  describe(`${name} road`, () => {
    it("has a fixed viewBox and one stop per row", () => {
      expect(road.width).toBeGreaterThan(0);
      expect(road.height).toBe(road.rowHeight * ROAD_STOPS.length);
      expect(road.viewBox).toBe(`0 0 ${road.width} ${road.height}`);
      expect(road.stops).toHaveLength(4);
      road.stops.forEach((s, i) => {
        expect(s.y).toBe(road.rowHeight * i + road.rowHeight / 2); // the middle of its row
        expect(s.x).toBeGreaterThan(0);
        expect(s.x).toBeLessThan(road.width);
      });
    });

    it("the line starts at the top, ends at the bottom and passes through every stop", () => {
      expect(road.d.startsWith(`M ${road.stops[0].x} 0`)).toBe(true);
      expect(road.d.endsWith(`${road.stops[3].x} ${road.height}`)).toBe(true);
      for (const s of road.stops) expect(road.d).toContain(`${s.x} ${s.y}`);
    });

    it("each stop sits at a growing share of the line, between 0 and 1", () => {
      const at = road.stops.map((s) => s.at);
      for (let i = 0; i < at.length; i++) {
        expect(at[i]).toBeGreaterThan(0);
        expect(at[i]).toBeLessThan(1);
        if (i > 0) expect(at[i]).toBeGreaterThan(at[i - 1]);
      }
    });
  });
}

describe("the phone road is simpler: a straight line down the left side", () => {
  it("never moves sideways", () => {
    expect(PHONE_ROAD.d).not.toMatch(/[CSQ]/);
    expect(new Set(PHONE_ROAD.stops.map((s) => s.x)).size).toBe(1);
    expect(PHONE_ROAD.width).toBeLessThanOrEqual(56);
  });

  it("its stops are at even shares of the line", () => {
    expect(PHONE_ROAD.stops.map((s) => s.at)).toEqual([0.125, 0.375, 0.625, 0.875]);
  });
});

describe("the wide road winds", () => {
  it("curves, swinging to both sides between the stops", () => {
    expect(WIDE_ROAD.d).toMatch(/C/);
    const xs = [...WIDE_ROAD.d.matchAll(/C ([\d.]+)/g)].map((m) => Number(m[1]));
    expect(Math.min(...xs)).toBeLessThan(WIDE_ROAD.width / 2);
    expect(Math.max(...xs)).toBeGreaterThan(WIDE_ROAD.width / 2);
  });
});

describe("roadDrawn and litCount", () => {
  it("draws with scroll, and reverses when scrolling back up", () => {
    expect(roadDrawn(0, true)).toBe(0);
    expect(roadDrawn(0.5, true)).toBe(0.5);
    expect(roadDrawn(1, true)).toBe(1);
    expect(roadDrawn(0.3, true)).toBeLessThan(roadDrawn(0.6, true));
  });

  it("not animating (no JavaScript, Reduce Motion): the whole road, drawn", () => {
    for (const p of [0, 0.4, 1]) expect(roadDrawn(p, false)).toBe(1);
  });

  it("broken progress shows the whole road", () => {
    expect(roadDrawn(Number.NaN, true)).toBe(1);
    expect(roadDrawn(-2, true)).toBe(0);
    expect(roadDrawn(3, true)).toBe(1);
  });

  it("a stop lights when the line reaches it, and goes dark again if the line pulls back", () => {
    const road = PHONE_ROAD;
    expect(litCount(0, road)).toBe(0);
    expect(litCount(road.stops[0].at - 0.01, road)).toBe(0);
    expect(litCount(road.stops[0].at, road)).toBe(1);
    expect(litCount(road.stops[2].at + 0.01, road)).toBe(3);
    expect(litCount(1, road)).toBe(4);
    expect(litCount(road.stops[1].at - 0.01, road)).toBe(1); // scrolled back up
  });
});
