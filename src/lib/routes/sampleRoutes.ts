import type { Route, RouteMonth, RouteMonthKind } from "./types";

// Sample data: three fictional people. Income is illustrative route data in integer cents.
function month(
  n: number,
  kind: RouteMonthKind,
  programIds: string[],
  incomeCents: number,
  note: string,
): RouteMonth {
  return { month: n, kind, programIds, incomeCents, note };
}

const CASHOUT = "prog-cashout-crew";
const STUDIO = "prog-studio-crew";
const TECH = "prog-next-level-tech";
const RIDGELINE = "prog-ridgeline-fire";

export const SAMPLE_ROUTES: Route[] = [
  {
    id: "stipend-chaser",
    name: "Stipend chaser",
    personName: "Tomas Reyes",
    tagline: "Hops from one quick-cash program to the next.",
    months: [
      month(1, "program", [CASHOUT], 260000, "Paid weekly, cash in hand."),
      month(2, "program", [CASHOUT], 260000, "Paid weekly, cash in hand."),
      month(3, "none", [], 0, "Gap between programs. Rent is due."),
      month(4, "program", [STUDIO], 320000, "Best money yet, but the hours wear him down."),
      month(5, "program", [STUDIO], 320000, "Long days. Sleeping less."),
      month(6, "program", [STUDIO], 320000, "Still showing up, but tired."),
      month(7, "none", [], 0, "Burned out. Stopped going."),
      month(8, "program", [CASHOUT], 130000, "Back for a half month of quick cash."),
      month(9, "none", [], 0, "No program lined up."),
      month(10, "none", [], 0, "No program lined up."),
      month(11, "none", [], 0, "Looking for the next stipend."),
      month(12, "none", [], 0, "No steady job yet."),
    ],
  },
  {
    id: "slow-and-steady",
    name: "Slow and steady",
    personName: "Denise Carter",
    tagline: "One longer program with lower early pay, then a job.",
    months: [
      month(1, "program", [TECH], 250000, "Lower pay than the quick-cash options. She budgets tight."),
      month(2, "program", [TECH], 250000, "Same monthly pay, every month."),
      month(3, "program", [TECH], 250000, "Learning IT support."),
      month(4, "program", [TECH], 250000, "Halfway through the fellowship."),
      month(5, "program", [TECH], 250000, "Practicing for interviews."),
      month(6, "program", [TECH], 250000, "Finishes the fellowship."),
      month(7, "job", [], 360000, "Job offer in IT support."),
      month(8, "job", [], 360000, "Steady paycheck."),
      month(9, "job", [], 360000, "Steady paycheck."),
      month(10, "job", [], 360000, "Steady paycheck."),
      month(11, "job", [], 360000, "Steady paycheck."),
      month(12, "job", [], 360000, "Still on the job."),
    ],
  },
  {
    id: "smart-stacker",
    name: "Smart stacker",
    personName: "Andre Whitfield",
    tagline: "A short paid program while starting a longer training.",
    months: [
      month(1, "program", [CASHOUT], 260000, "Quick cash while he looks for longer training."),
      month(2, "program", [CASHOUT, RIDGELINE], 520000, "Finishes the short program while starting the longer one."),
      month(3, "program", [RIDGELINE], 260000, "The longer training pays steadily."),
      month(4, "program", [RIDGELINE], 260000, "Steady pay."),
      month(5, "program", [RIDGELINE], 260000, "Steady pay."),
      month(6, "program", [RIDGELINE], 260000, "Steady pay."),
      month(7, "program", [RIDGELINE], 260000, "Finishes the crew."),
      month(8, "job", [], 340000, "Hired by a fire agency."),
      month(9, "job", [], 340000, "Steady paycheck."),
      month(10, "job", [], 340000, "Steady paycheck."),
      month(11, "job", [], 340000, "Steady paycheck."),
      month(12, "job", [], 340000, "Still on the job."),
    ],
  },
];
