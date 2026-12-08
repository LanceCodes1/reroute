// U37 landing story: pure scroll math, so the components only wire Motion values to these functions.
// Transform and opacity only. Not animating (Reduce Motion, no JavaScript yet) = fully shown and still.

export const SCENE_SLIDE_PX = 40; // how far a scene slides as it comes in or leaves
export const ROUTE_START = 0.06; // the bit of road already drawn at the top of the page

const EXIT_HOLD = 0.3; // a leaving scene stays fully readable for the first 30% of the way out

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

// enter: 0 below the screen → 1 once in. exit: 0 on screen → 1 once gone off the top. Broken input shows the scene.
export function sceneStyle(enter: number, exit: number, animate: boolean): { opacity: number; y: number } {
  if (!animate) return { opacity: 1, y: 0 };
  const e = Number.isFinite(enter) ? clamp01(enter) : 1;
  const x = Number.isFinite(exit) ? clamp01(exit) : 0;
  const leaving = clamp01((x - EXIT_HOLD) / (1 - EXIT_HOLD));
  const opacity = Math.min(e, 1 - leaving);
  const y = (1 - e) * SCENE_SLIDE_PX - leaving * SCENE_SLIDE_PX;
  // Rounded so tiny float noise never leaves a scene at 0.9999 or 1e-16 px.
  return { opacity: Math.round(opacity * 1000) / 1000, y: Math.round(y * 100) / 100 || 0 };
}

// progress: how far down the story the visitor is (0 to 1). Returns how much of the route line is drawn (0 to 1).
export function routeDrawn(progress: number, animate: boolean): number {
  if (!animate || !Number.isFinite(progress)) return 1;
  return ROUTE_START + (1 - ROUTE_START) * clamp01(progress);
}
