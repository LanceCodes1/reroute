// U35 (DESIGN-SYSTEM 7, row 4): the Path Builder chart reveal takes 400 to 600 ms in all, every path included.
// Times are in seconds (Motion's unit). Not animating (Reduce Motion, before mount) = everything instant.
export const REVEAL_BUDGET_S = 0.6;

const STAGGER = 0.06; // each line starts a little after the one before, so they still draw one after another
const LINE = 0.32;
const BAND_AFTER = 0.15; // the soft range band fades in while its line is drawing
const BAND = 0.2;
const LABEL = 0.15; // end labels and stop markers fade in as their line finishes

export type RevealTiming = {
  lineDelay: (i: number) => number;
  lineDuration: number;
  bandDelay: (i: number) => number;
  bandDuration: number;
  labelDelay: (i: number) => number;
  labelDuration: number;
  markerDelay: (i: number) => number;
  markerDuration: number;
};

export function revealTiming(animating: boolean): RevealTiming {
  if (!animating) {
    const zero = () => 0;
    return { lineDelay: zero, lineDuration: 0, bandDelay: zero, bandDuration: 0, labelDelay: zero, labelDuration: 0, markerDelay: zero, markerDuration: 0 };
  }
  const lineDelay = (i: number) => i * STAGGER;
  return {
    lineDelay,
    lineDuration: LINE,
    bandDelay: (i) => lineDelay(i) + BAND_AFTER,
    bandDuration: BAND,
    labelDelay: (i) => lineDelay(i) + LINE,
    labelDuration: LABEL,
    markerDelay: (i) => lineDelay(i) + LINE,
    markerDuration: LABEL,
  };
}

// When the last part of the reveal finishes, for `pathCount` paths.
export function revealEnd(pathCount: number, animating: boolean): number {
  const t = revealTiming(animating);
  let end = 0;
  for (let i = 0; i < pathCount; i++) {
    end = Math.max(
      end,
      t.lineDelay(i) + t.lineDuration,
      t.bandDelay(i) + t.bandDuration,
      t.labelDelay(i) + t.labelDuration,
      t.markerDelay(i) + t.markerDuration,
    );
  }
  return end;
}
