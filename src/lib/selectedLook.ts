// Hallmark fixes (Lance, Dec 11): one selection style everywhere, the program card's. A 2 px ring in the focus color
// (Midnight on light, Amber on dark: the 3:1 edge, DESIGN-SYSTEM §4) plus a check and words. Never an amber fill:
// amber means the main action. (The nav's amber cushion is the design system's "active page", not a selection.)
export const SELECTED_RING = "ring-2 ring-focus";
export const SELECTED_RING_WHEN_CHECKED = "has-[:checked]:ring-2 has-[:checked]:ring-focus";
