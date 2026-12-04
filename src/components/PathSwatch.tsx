// Path identity = color + marker shape, so color is never the only cue. Colors come from the --path-n tokens.
export const PATH_SHAPES = ["circle", "square", "diamond"] as const;
export type PathShapeKind = (typeof PATH_SHAPES)[number];

export const pathColor = (index: number) => `var(--path-${(index % 3) + 1})`;
export const pathShape = (index: number): PathShapeKind => PATH_SHAPES[index % 3];

// A filled marker centered at (cx, cy); usable inside any <svg>.
export function ShapeMark({ kind, cx, cy, r, fill }: { kind: PathShapeKind; cx: number; cy: number; r: number; fill: string }) {
  if (kind === "circle") return <circle cx={cx} cy={cy} r={r} fill={fill} />;
  if (kind === "square") return <rect x={cx - r} y={cy - r} width={r * 2} height={r * 2} rx={1} fill={fill} />;
  return <polygon points={`${cx},${cy - r * 1.25} ${cx + r * 1.25},${cy} ${cx},${cy + r * 1.25} ${cx - r * 1.25},${cy}`} fill={fill} />;
}

export function PathSwatch({ index }: { index: number }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" className="shrink-0">
      <ShapeMark kind={pathShape(index)} cx={8} cy={8} r={5} fill={pathColor(index)} />
    </svg>
  );
}
