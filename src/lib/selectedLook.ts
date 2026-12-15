// Select-style restyle (Lance, Dec 14): one selected look everywhere something is picked. A 2 px teal-green ring
// (--selected: Route Teal #00796F light, #2EC4A0 dark) plus a light teal fill (--selected-fill, solid per theme so muted
// text stays AA) and a check. Never an amber fill: amber means the main action. (Was: a 2 px ring in the focus color,
// Hallmark fixes, Dec 11.) The nav's amber cushion is the design system's "active page", not a selection.
// The border turns teal too (important, so it wins over each place's own border color): one solid teal outline.
export const SELECTED_RING = "border-selected! ring-2 ring-selected selected-fill";
export const SELECTED_RING_WHEN_CHECKED =
  "has-[:checked]:border-selected! has-[:checked]:ring-2 has-[:checked]:ring-selected has-[:checked]:selected-fill";

// The one hover for a clickable card or chip: the Sample routes tabs' lift (rises 2 px with a soft shadow, a press on
// phones, the shadow only under Reduce Motion) plus a faint tint. keep-ring holds a selected ring under the hover shadow.
export const HOVER_LIFT = "lift keep-ring hover:bg-muted";
