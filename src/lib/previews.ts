import type { RawProgramInput } from "@/lib/validateProgramInput";
import { formatPay } from "@/lib/formatPay";
import { toPayInfo, type ProgramCardInput } from "@/lib/toProgramCard";
import { DEMO_TRIO } from "@/data/seedData";

// U45 (Lance, Dec 8): words and sample content for the Flyer Drop and My Route preview pages. Nothing here saves,
// sends or calls AI; the pages are real components that get wired up later.
export const PREVIEW_BANNER = "Preview: coming soon. This page doesn't save or send anything yet.";
// Flyer Drop v1 (Dec 9): the real feature is live for navigators, so its page says so and points there.
export const FLYER_LIVE_BANNER = "Flyer Drop is live for navigators. This page shows an example; the real one is in Admin · Navigator.";
export const FLYER_DROP_LINE = "Paste a flyer. AI drafts the listing. A navigator checks it before anyone sees it.";
export const MY_ROUTE_LINE = "Save the routes you're weighing and come back to them.";
export const BLANK = "Blank: the flyer doesn't say.";
// a-coming-soon (Lance, Dec 14): the two other Coming next previews. Their lines are the What's next sentences, word
// for word (docs/scope.md, Dec 7); the banner is Lance's label.
export const COMING_SOON_BANNER = "Coming soon: a preview, not live yet";
export const REROUTE_INSIDE_LINE = "Plan your route before release, with lessons learned from people already home.";
export const ROUTE_SHARING_LINE = "Share your route to help the next person coming home. No names, and a navigator approves it first.";
// a-coming-soon-2 (Lance, Dec 15): the non-working samples on those two pages, in Lance's words. Fictional; no names.
export const RELEASE_PLAN_STEPS = ["Look at programs that pay from Month 1", "Save the ones that fit", "Share the plan with your navigator"];
export const LESSONS_FROM_HOME = ["Get your ID first. Most programs ask for it.", "Ask if pay starts week one or month two."];
// Stops are existing sample programs (names come from the sample data by id, never typed in here).
export const SHARED_ROUTE_STOPS = [
  { id: "prog-cashout-crew", months: "Months 1–3" },
  { id: "prog-night-aide", months: "Months 4–6" },
  { id: "prog-peer-support", months: "Months 7–9" },
];
export const SHARED_ITEMS = ["Programs", "Order", "Months"];
export const NEVER_SHARED_ITEMS = ["Name", "Photo", "Location"];

// The Add Program fields a draft would fill, with ProgramForm's own labels (a test keeps them in step).
export const DRAFT_FIELDS = [
  { key: "name", label: "Program name" },
  { key: "orgName", label: "Organization running it" },
  { key: "area", label: "Area" },
  { key: "shortDescription", label: "Short description" },
  { key: "infoUrl", label: "Info link" },
  { key: "duration", label: "How long it lasts" },
  { key: "payType", label: "How does it pay?" },
  { key: "conditionsStatus", label: "Are there conditions to get paid?" },
  { key: "conditionsNote", label: "Conditions note" },
] as const;

// A made-up flyer (Sample data). It says nothing about pay or length, so those stay blank.
export const SAMPLE_FLYER = {
  title: "Pier Nine Kitchen Crew",
  text: [
    "Pier Nine Community Kitchen",
    "Learn commercial kitchen skills alongside a working crew.",
    "Open to adults coming home from incarceration.",
    "Where: Wilmington",
    "Info sessions on site. Bring an ID.",
    "Learn more: https://pier-nine-kitchen.example/crew",
  ].join("\n"),
};

// What a draft of that flyer would hold: only words the flyer says, copied exactly. Missing keys stay blank.
export const SAMPLE_DRAFT: RawProgramInput = {
  name: "Pier Nine Kitchen Crew",
  orgName: "Pier Nine Community Kitchen",
  area: "Wilmington",
  shortDescription: "Learn commercial kitchen skills alongside a working crew.",
  infoUrl: "https://pier-nine-kitchen.example/crew",
};

export type DraftRow = { key: string; label: string; value: string | null };

// One row per Add Program field; an empty or missing value is null (shown as BLANK), never guessed.
export function draftRows(draft: RawProgramInput): DraftRow[] {
  return DRAFT_FIELDS.map(({ key, label }) => {
    const v = draft[key]?.trim();
    return { key, label, value: v ? v : null };
  });
}

export type SavedRoute = { kind: "comparison" | "stack"; title: string; ids: string[] };

// One saved comparison (the demo trio) and one saved stack, using real sample programs.
export const SAVED_ROUTES: SavedRoute[] = [
  { kind: "comparison", title: "Quick cash or training?", ids: DEMO_TRIO },
  { kind: "stack", title: "Paid now, training next", ids: ["prog-cashout-crew", "prog-peer-support"] },
];

export type SavedRouteView = {
  kind: SavedRoute["kind"];
  title: string;
  programs: { id: string; name: string; payText: string }[];
  viewHref: string | null;
};

// Names and pay come from the program data (formatPay); a missing or retired program is left out, never invented.
// Only a comparison has a page to open today, so a stack has no View link yet.
export function savedRouteView(route: SavedRoute, programs: ProgramCardInput[]): SavedRouteView {
  const kept = route.ids
    .map((id) => programs.find((p) => p.id === id && p.status === "active"))
    .filter((p): p is ProgramCardInput => p !== undefined);
  const viewHref = route.kind === "comparison" && kept.length >= 2 ? `/compare?ids=${kept.map((p) => p.id).join(",")}` : null;
  return {
    kind: route.kind,
    title: route.title,
    programs: kept.map((p) => ({ id: p.id, name: p.name, payText: formatPay(toPayInfo(p)) })),
    viewHref,
  };
}
