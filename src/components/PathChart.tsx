"use client";

import { useEffect, useId, useLayoutEffect, useReducer, useRef, useSyncExternalStore } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ShapeMark, pathColor, pathShape } from "@/components/PathSwatch";
import { formatMoneyCents } from "@/lib/pathChart/formatMoney";
import { effortBadge } from "@/lib/pathChart/effortText";
import { spreadLabels, wrapLabel } from "@/lib/pathChart/layout";
import { buildRuns, gapExtent, interpolateMid, monthToX, niceMax, valueToY } from "@/lib/pathChart/scale";
import { motionMode } from "@/lib/pathChart/motionMode";
import { revealTiming } from "@/lib/pathChart/revealTiming";
import { ifHiredNote } from "@/lib/pathChart/pathTypeNote";
import { groupStops, STOPS_LANE_LABEL } from "@/lib/pathChart/stopLabels";
import { placeTooltip } from "@/lib/pathChart/tooltipPlacement";
import { tooltipReducer } from "@/lib/pathChart/tooltipState";
import type { PathProjection } from "@/lib/projection/types";

// All drawing numbers come from the pure helpers in lib/pathChart; the server computed every dollar.
const VBW = 960;
const VBH = 364;
// U32: the chart draws between MIN_W and MAX_W px (on phones it scrolls sideways inside its box), so its scale is
// 780/960 to 950/960. These sizes then show at 13.1 to 15.98 px (FS_MAIN) and 12.2 to 14.8 px (FS_SMALL): 13 px+ and
// 12 px+ everywhere, never over 16 px (Lance's approved exception, DESIGN-SYSTEM 2), even at a larger browser text size.
const MIN_W = 780;
const MAX_W = 950;
const FS_MAIN = 16.15; // money and month labels, path names
const FS_SMALL = 15; // captions, axis titles, notes, effort badges, "Not enough info"
const NAME_LINE = 20;
const BADGE_H = 22;
// Dec 11: left margin 108 → 168 so "Where people stopped" (149 units at 15 px) fits on one line inside the chart.
const M = { l: 168, r: 222, t: 34, b: 0 };
const PLOT_W = VBW - M.l - M.r;
const VALUES_H = 268; // $0 sits at the bottom of this area
const LANE_Y = VALUES_H + 12; // the stops lane lives below the $0 line, so it never reads as $0
const LANE_H = 20;
const AXIS_LABEL_Y = LANE_Y + LANE_H + 22;
const TICKS = [0, 0.25, 0.5, 0.75, 1];
const MONTH_TICKS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 24, 36, 60];

// false on the server and during hydration, true after; lets server and first client render match exactly.
const noopSubscribe = () => () => {};
const useMounted = () => useSyncExternalStore(noopSubscribe, () => true, () => false);

export function PathChart({ paths, pathTypes }: { paths: PathProjection[]; pathTypes: Record<string, string | null> }) {
  const uid = useId().replace(/:/g, "");
  const reduce = useReducedMotion();
  const mode = motionMode(useMounted(), reduce);
  const animating = mode === "animate";
  const motionKey = animating ? "a" : "s"; // remount marks when animation starts so `initial` applies
  const boxRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const [active, dispatch] = useReducer(tooltipReducer, null);
  const open = (pathIndex: number, month: number) => dispatch({ type: "open", target: { pathIndex, month } });
  const close = () => dispatch({ type: "close" });

  // While a tooltip is open: Esc, or a tap/click anywhere outside a stop marker, closes it.
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && dispatch({ type: "close" });
    const onPointer = (e: PointerEvent) => {
      if (!(e.target as Element | null)?.closest?.("[data-stop-marker]")) dispatch({ type: "close" });
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [active]);

  const knownHighs = paths.flatMap((p) => p.months.map((m) => m.high)).filter((v): v is number => v !== null);
  const max = niceMax(knownHighs.length ? Math.max(...knownHighs) : null);
  const x = (month: number) => monthToX(month, PLOT_W);
  const y = (cents: number) => valueToY(cents, max, VALUES_H);

  const drawn = paths.map((p) => ({ path: p, ...buildRuns(p.months) }));

  // Right-margin labels: anchored to each line's last known point, spread so they never overlap.
  const anchors = drawn.map(({ runs }) => {
    const last = runs.at(-1)?.points.at(-1);
    return last ? { x: x(last.month), y: y(last.mid!) } : null;
  });
  const notes = paths.map((p) => ifHiredNote(pathTypes[p.programId]));
  const nameLines = paths.map((p) => wrapLabel(p.name, 19, 3)); // up to 3 lines before cutting
  // Label block: name lines + optional "if hired" line, then the effort badge.
  const blockHeights = paths.map((_, i) => 6 + (nameLines[i].length + (notes[i] ? 1 : 0)) * NAME_LINE + BADGE_H);
  const tallest = Math.max(0, ...blockHeights);
  // The label column may use the top margin too (nothing else is drawn right of the plot up there).
  const labelTops = spreadLabels(
    anchors.map((a) => (a ? a.y - 20 : VALUES_H / 2)),
    tallest + 4,
    -M.t + 2,
    LANE_Y + LANE_H - tallest,
  );

  const reveal = revealTiming(animating); // U35: the whole reveal ends within 600 ms
  const tooltipPath = active ? paths[active.pathIndex] : null;
  const tooltipGroup = tooltipPath ? groupStops(tooltipPath.stops).find((g) => g.month === active!.month) : null;

  function markerPos(pathIndex: number, month: number, count: number) {
    const mid = interpolateMid(paths[pathIndex].months, month);
    if (mid !== null) return { x: x(month), y: y(mid), inLane: false };
    // Unknown pay at that month: sit in the stops lane, nudged apart from other paths' markers.
    return { x: x(month) + (pathIndex - (count - 1) / 2) * 11, y: LANE_Y + LANE_H / 2 - 2, inLane: true };
  }

  // Measure before paint and keep the tooltip fully inside the chart box (it clips on every side).
  useLayoutEffect(() => {
    const box = boxRef.current;
    const tip = tipRef.current;
    if (!active || !box || !tip) return;
    const scale = box.clientWidth / VBW;
    const pos = markerPos(active.pathIndex, active.month, paths.length);
    const placed = placeTooltip(
      { x: (M.l + pos.x) * scale, y: (M.t + pos.y) * scale },
      { width: box.clientWidth, height: box.clientHeight },
      { width: tip.offsetWidth, height: tip.offsetHeight },
      12 + 6 * scale,
      4,
      (M.l + PLOT_W + 6) * scale, // R2: never over the program labels in the right margin
    );
    tip.style.left = `${placed.left}px`;
    tip.style.top = `${placed.top}px`;
    tip.dataset.side = placed.side;
    tip.style.visibility = "visible";
  });

  return (
    <div className="overflow-x-auto" role="region" aria-label="Earnings projection chart. Scrolls sideways on small screens." tabIndex={0}>
      <div ref={boxRef} className="relative" style={{ minWidth: MIN_W, maxWidth: MAX_W }}>
        <svg viewBox={`0 0 ${VBW} ${VBH}`} className="block h-auto w-full" role="group" aria-label="Projected earnings per month for each path. The table after the chart has the same numbers.">
          <defs>
            {paths.map((_, i) => (
              <pattern key={i} id={`${uid}-hatch-${i}`} patternUnits="userSpaceOnUse" width="9" height="9" patternTransform={`rotate(${i % 2 ? -45 : 45})`}>
                <line x1="0" y1="0" x2="0" y2="9" stroke={pathColor(i)} strokeWidth="2" strokeOpacity="0.4" />
              </pattern>
            ))}
          </defs>

          <g transform={`translate(${M.l} ${M.t})`}>
            {/* Captions for the two halves of the timeline */}
            <text x={0} y={-14} fontSize={FS_SMALL} fill="var(--muted-foreground)">Year 1, month by month</text>
            <text x={x(12) + 14} y={-14} fontSize={FS_SMALL} fill="var(--muted-foreground)">Year 2, 3 and 5</text>

            {/* Money gridlines and labels (per month). R2: the inner lines are lighter; the $0 line stays solid. */}
            {TICKS.map((t) => (
              <g key={t}>
                <line
                  data-gridline={t === 0 ? "base" : "inner"}
                  x1={0}
                  x2={PLOT_W}
                  y1={y(max * t)}
                  y2={y(max * t)}
                  stroke="var(--border)"
                  strokeWidth={t === 0 ? 1.5 : 1}
                  strokeOpacity={t === 0 ? 1 : 0.5}
                />
                <text x={-10} y={y(max * t) + 5} textAnchor="end" fontSize={FS_MAIN} fill="var(--muted-foreground)">
                  {formatMoneyCents(max * t)}
                </text>
              </g>
            ))}
            <text transform={`translate(${-M.l + 18} ${VALUES_H / 2}) rotate(-90)`} textAnchor="middle" fontSize={FS_SMALL} fill="var(--muted-foreground)">
              Earnings per month
            </text>
            <line x1={x(12)} x2={x(12)} y1={0} y2={LANE_Y + LANE_H} stroke="var(--border)" strokeDasharray="3 4" />

            {/* Stops lane */}
            <rect x={0} y={LANE_Y} width={PLOT_W} height={LANE_H} rx={4} fill="var(--muted)" fillOpacity={0.5} />
            <text x={-10} y={LANE_Y + LANE_H / 2 + 5.5} textAnchor="end" fontSize={FS_SMALL} fill="var(--muted-foreground)">{STOPS_LANE_LABEL}</text>

            {/* Month labels */}
            {MONTH_TICKS.map((m) => (
              <text key={m} x={x(m)} y={AXIS_LABEL_Y} textAnchor="middle" fontSize={FS_MAIN} fill="var(--muted-foreground)">
                {m <= 12 ? m : `Year ${m / 12}`}
              </text>
            ))}

            {/* Unknown months: hatched column, never a line at $0 */}
            {drawn.map(({ path, gaps }, i) =>
              gaps.map((gap) => {
                const { x0, x1 } = gapExtent(gap, PLOT_W);
                const wide = x1 - x0 > 140;
                const cx = (x0 + x1) / 2;
                const cy = VALUES_H * 0.5 + (i - (paths.length - 1) / 2) * 26;
                // Rotated label x: offset per path, but never left of x=9, so it can't cover the money labels.
                const lx = Math.max(10, cx + (i - (paths.length - 1) / 2) * 20);
                return (
                  <g key={`${path.programId}-${gap.startMonth}`} aria-hidden="true">
                    <rect x={x0} y={0} width={x1 - x0} height={VALUES_H} fill={`url(#${uid}-hatch-${i})`} />
                    <text
                      x={wide ? cx : lx}
                      y={wide ? cy : VALUES_H / 2}
                      transform={wide ? undefined : `rotate(-90 ${lx} ${VALUES_H / 2})`}
                      textAnchor="middle"
                      fontSize={FS_SMALL}
                      fill="var(--foreground)"
                      stroke="var(--card)"
                      strokeWidth="3"
                      paintOrder="stroke"
                    >
                      Not enough info
                    </text>
                  </g>
                );
              }),
            )}

            {/* Animated marks. Pending (before mount) is hidden by CSS only when motion is allowed. */}
            <g className={mode === "pending" ? "pb-pending" : undefined}>
            {/* Bands and lines, drawn left to right like a route being driven */}
            {drawn.map(({ path, runs }, i) => (
              <g key={path.programId} aria-hidden="true">
                {runs.map((run, r) => {
                  const pts = run.points;
                  if (pts.length === 1) {
                    const p = pts[0];
                    return (
                      <g key={r}>
                        <line x1={x(p.month)} x2={x(p.month)} y1={y(p.high!)} y2={y(p.low!)} stroke={pathColor(i)} strokeOpacity={0.35} strokeWidth={6} strokeLinecap="round" />
                        <circle cx={x(p.month)} cy={y(p.mid!)} r={4} fill={pathColor(i)} />
                      </g>
                    );
                  }
                  const top = pts.map((p) => `${x(p.month)},${y(p.high!)}`);
                  const bottom = [...pts].reverse().map((p) => `${x(p.month)},${y(p.low!)}`);
                  const line = pts.map((p, k) => `${k ? "L" : "M"}${x(p.month)},${y(p.mid!)}`).join(" ");
                  return (
                    <g key={r}>
                      <motion.path
                        key={`band-${motionKey}`}
                        d={`M${top.join(" L")} L${bottom.join(" L")} Z`}
                        fill={pathColor(i)}
                        initial={animating ? { opacity: 0 } : false}
                        animate={{ opacity: 0.16 }}
                        transition={{ duration: reveal.bandDuration, delay: reveal.bandDelay(i) }}
                      />
                      <motion.path
                        key={`line-${motionKey}`}
                        d={line}
                        fill="none"
                        stroke={pathColor(i)}
                        strokeWidth={3}
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        initial={animating ? { pathLength: 0 } : false}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: reveal.lineDuration, delay: reveal.lineDelay(i), ease: "easeInOut" }}
                      />
                    </g>
                  );
                })}
              </g>
            ))}

            {/* End labels: name, effort badge, and a dotted leader from the line's last point */}
            {drawn.map(({ path }, i) => {
              const top = labelTops[i];
              const anchor = anchors[i];
              const lines = nameLines[i];
              const note = notes[i];
              const badge = effortBadge(path.effort);
              const badgeY = top + 6 + (lines.length + (note ? 1 : 0)) * NAME_LINE;
              return (
                <motion.g
                  key={`${path.programId}-${motionKey}`}
                  initial={animating ? { opacity: 0 } : false}
                  animate={{ opacity: 1 }}
                  transition={{ duration: reveal.labelDuration, delay: reveal.labelDelay(i) }}
                >
                  {anchor && (
                    <line x1={anchor.x + 6} y1={anchor.y} x2={PLOT_W + 8} y2={top + 11} stroke={pathColor(i)} strokeDasharray="2 3" aria-hidden="true" />
                  )}
                  <g data-path-label>
                  <ShapeMark kind={pathShape(i)} cx={PLOT_W + 18} cy={top + 11} r={6} fill={pathColor(i)} />
                  <text fontSize={FS_MAIN} fontWeight="600" fill="var(--foreground)">
                    {lines.map((line, k) => (
                      <tspan key={k} x={PLOT_W + 30} y={top + 16 + k * NAME_LINE}>{line}</tspan>
                    ))}
                  </text>
                  {note && (
                    <text x={PLOT_W + 30} y={top + 16 + lines.length * NAME_LINE} fontSize={FS_SMALL} fontStyle="italic" fill="var(--muted-foreground)">
                      {note}
                    </text>
                  )}
                  {/* R2: the effort pill takes a light tint of the path's color, like its band on the graph; the word stays. */}
                  <g data-effort-pill>
                    <rect data-effort-base x={PLOT_W + 30} y={badgeY} width={badge.length * 8.8 + 20} height={BADGE_H} rx={BADGE_H / 2} fill="var(--card)" />
                    <rect data-effort-tint x={PLOT_W + 30} y={badgeY} width={badge.length * 8.8 + 20} height={BADGE_H} rx={BADGE_H / 2} fill={pathColor(i)} fillOpacity={0.16} stroke={pathColor(i)} strokeWidth={1.5} />
                    <text x={PLOT_W + 40} y={badgeY + 16} fontSize={FS_SMALL} fill="var(--foreground)">{badge}</text>
                  </g>
                  </g>
                  <title>{`${path.name}${note ? ` (${note})` : ""}: effort ${badge}`}</title>
                </motion.g>
              );
            })}

            {/* Stop markers: hollow circles; counts only in the tooltip. Reachable by keyboard. */}
            {drawn.map(({ path }, i) => {
              const groups = groupStops(path.stops);
              return groups.map((g) => {
                const pos = markerPos(i, g.month, paths.length);
                const isActive = active?.pathIndex === i && active.month === g.month;
                const label = `${path.name}, ${g.heading}: ${g.lines.join("; ")}`;
                return (
                  <motion.g
                    key={`${path.programId}-${g.month}-${motionKey}`}
                    initial={animating ? { opacity: 0 } : false}
                    animate={{ opacity: 1 }}
                    transition={{ duration: reveal.markerDuration, delay: reveal.markerDelay(i) }}
                  >
                    <g
                      tabIndex={0}
                      role="button"
                      aria-label={label}
                      aria-describedby={isActive ? `${uid}-tip` : undefined}
                      className="cursor-pointer outline-none"
                      data-stop-marker
                      onMouseEnter={() => open(i, g.month)}
                      onMouseLeave={close}
                      onFocus={() => open(i, g.month)}
                      onBlur={close}
                      onClick={() => open(i, g.month)} // sets, never toggles: a tap fires hover, focus, then click
                    >
                      <circle cx={pos.x} cy={pos.y} r={15} fill="transparent" />
                      {isActive && <circle cx={pos.x} cy={pos.y} r={11} fill="none" stroke="var(--foreground)" strokeWidth={2} />}
                      <circle cx={pos.x} cy={pos.y} r={6} fill="var(--card)" stroke={pathColor(i)} strokeWidth={2.5} />
                    </g>
                  </motion.g>
                );
              });
            })}
            </g>
          </g>
        </svg>

        {/* Tooltip: plain HTML so text wraps and stays readable; positioned from the same coordinates. */}
        {tooltipPath && tooltipGroup && active && (
          <div
            ref={tipRef}
            id={`${uid}-tip`}
            role="tooltip"
            className="pointer-events-none absolute top-0 left-0 z-10 w-56 rounded-lg border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md"
            style={{ visibility: "hidden" }} // shown once measured and placed (before paint)
          >
            <p className="font-medium">
              {tooltipPath.name}
              {notes[active.pathIndex] && <span className="font-normal text-muted-foreground"> ({notes[active.pathIndex]})</span>}
            </p>
            <p className="text-xs text-muted-foreground">{tooltipGroup.heading}</p>
            {tooltipGroup.lines.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
