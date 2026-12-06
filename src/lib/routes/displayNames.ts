import type { Route } from "./types";

// What each road is called on screen (U21). Route ids stay the same everywhere else.
export const ROUTE_DISPLAY_NAMES: Record<string, string> = {
  "stipend-chaser": "Short-term income",
  "slow-and-steady": "Steady training",
  "smart-stacker": "Combined pathway",
};

export function routeDisplayName(route: Route): string {
  return ROUTE_DISPLAY_NAMES[route.id] ?? route.name;
}
