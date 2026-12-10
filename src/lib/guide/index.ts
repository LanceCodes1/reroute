import { ARI_GUIDE } from "./ari";
import { BROWSE_GUIDE } from "./browse";
import { COMPARE_GUIDE } from "./compare";
import { NAVIGATOR_GUIDE } from "./navigator";
import { ROUTES_GUIDE } from "./routes";
import { STACK_GUIDE } from "./stack";
import type { PageGuide } from "./types";

export type { GuidePart, GuideStep, PageGuide } from "./types";

// Page guide (Round 2, Lance, Dec 8). The shell shows "Show me how" on these pages only, matched on the exact path.
export const GUIDE_BUTTON_LABEL = "Show me how";
export const GUIDE_CLOSE_LABEL = "Got it";
export const GUIDE_TITLE = "How this page works";

// Dec 9: Admin · Navigator added (Lance), for Flyer Drop.
export const GUIDES: PageGuide[] = [BROWSE_GUIDE, COMPARE_GUIDE, ARI_GUIDE, STACK_GUIDE, ROUTES_GUIDE, NAVIGATOR_GUIDE];

export function guideFor(pathname: string): PageGuide | null {
  return GUIDES.find((g) => g.path === pathname) ?? null;
}
