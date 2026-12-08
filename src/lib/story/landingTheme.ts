// U37 midnight look: the decorative colors, in one place so the contrast test checks exactly what the page draws.
// Original palette (DESIGN-SYSTEM 1.1 plus two soft accents); no brand colors copied.

// Small soft glows, static (no loops). alpha = strength at the glow's center.
export const GLOWS = [
  { name: "violet", color: "#8B7CF6", alpha: 0.2 },
  { name: "coral", color: "#FF7F6B", alpha: 0.16 },
] as const;

// The route line: Signal Amber into Teal Light. alpha = the brightest it gets (its soft halo is fainter).
export const ROUTE_LINE = { from: "#FFBF47", to: "#1FB5A7", alpha: 0.85 } as const;

// The words sit on a near-solid midnight scrim, so a line or glow passing behind them never lowers contrast.
export const SCRIM_ALPHA = 0.88;

// A CSS radial-gradient for one glow, fading to nothing.
export function glowGradient(color: string, alpha: number): string {
  const a = Math.round(alpha * 255).toString(16).padStart(2, "0");
  return `radial-gradient(closest-side, ${color}${a}, ${color}00)`;
}
