import { EXAMPLE_COMPARE_HREF } from "@/lib/siteLinks";

// U41 item 1, THE ROAD: the landing's "How it works" as one thick amber line through four stops. Everything here is
// fixed (viewBoxes, row heights, the path, where each stop sits along it), so the first HTML holds the whole road and
// nothing is measured in the browser. Motion only changes how much of the line is drawn.

// /ari isn't on main yet (Dec 8): Ask Ari goes to the example comparison's Ask Ari panel. Recheck before any merge.
// Also used by the landing's Meet Ari button.
export const ASK_ARI_HREF = `${EXAMPLE_COMPARE_HREF}#ask-ari`;

export const ROAD_STOPS = [
  { key: "browse", label: "Browse", text: "See what each program pays.", href: "/programs" },
  { key: "compare", label: "Compare", text: "Put two or three side by side.", href: EXAMPLE_COMPARE_HREF },
  { key: "ask", label: "Ask Ari", text: "Get the trade-offs in plain words.", href: ASK_ARI_HREF },
  { key: "route", label: "Choose your route", text: "See your money month by month.", href: "/stack" },
] as const;

export type RoadStopPoint = { x: number; y: number; at: number }; // at = share of the line's length (0 to 1)
export type Road = { width: number; height: number; rowHeight: number; viewBox: string; d: string; stops: RoadStopPoint[] };

type Pt = [number, number];

// Length of a cubic Bézier, by summing short straight steps (plenty for lighting stops at the right moment).
function cubicLength(p0: Pt, p1: Pt, p2: Pt, p3: Pt, steps = 400): number {
  let len = 0;
  let [px, py] = p0;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    const x = u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0];
    const y = u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1];
    len += Math.hypot(x - px, y - py);
    px = x;
    py = y;
  }
  return len;
}

// Wide screens: a 200-wide column in the middle; the line swings left, then right, between stops (one per row).
function wideRoad(): Road {
  const width = 200;
  const rowHeight = 130; // the whole "How it works" scene still fits a 1440×900 screen
  const height = rowHeight * ROAD_STOPS.length;
  const x = width / 2;
  const ys = ROAD_STOPS.map((_, i) => rowHeight * i + rowHeight / 2);
  const parts = [`M ${x} 0`, `L ${x} ${ys[0]}`];
  const lengths: number[] = [ys[0]]; // straight in from the top
  for (let i = 0; i < ys.length - 1; i++) {
    const swing = i % 2 === 0 ? 20 : 180;
    const [y0, y1] = [ys[i], ys[i + 1]];
    parts.push(`C ${swing} ${y0 + 50} ${swing} ${y1 - 50} ${x} ${y1}`);
    lengths.push(cubicLength([x, y0], [swing, y0 + 50], [swing, y1 - 50], [x, y1]));
  }
  parts.push(`L ${x} ${height}`);
  lengths.push(height - ys[ys.length - 1]);
  const total = lengths.reduce((a, b) => a + b, 0);
  let run = 0;
  const stops = ys.map((y, i) => {
    run += lengths[i];
    return { x, y, at: run / total };
  });
  return { width, height, rowHeight, viewBox: `0 0 ${width} ${height}`, d: parts.join(" "), stops };
}

// Phones: simpler, a straight line down the left side.
function phoneRoad(): Road {
  const width = 48;
  const rowHeight = 112;
  const height = rowHeight * ROAD_STOPS.length;
  const x = width / 2;
  const ys = ROAD_STOPS.map((_, i) => rowHeight * i + rowHeight / 2);
  const d = [`M ${x} 0`, ...ys.map((y) => `L ${x} ${y}`), `L ${x} ${height}`].join(" ");
  return { width, height, rowHeight, viewBox: `0 0 ${width} ${height}`, d, stops: ys.map((y) => ({ x, y, at: y / height })) };
}

export const WIDE_ROAD = wideRoad();
export const PHONE_ROAD = phoneRoad();

// progress: how far the visitor has scrolled through the road (0 to 1). Not animating (no JavaScript, Reduce Motion) or
// broken input: the whole road. Scrolling back up lowers progress, so the line pulls back.
export function roadDrawn(progress: number, animate: boolean): number {
  if (!animate || !Number.isFinite(progress)) return 1;
  return Math.min(1, Math.max(0, progress));
}

// How many stops the drawn line has reached (they light in order).
export function litCount(drawn: number, road: Road): number {
  return road.stops.filter((s) => drawn + 1e-9 >= s.at).length;
}
