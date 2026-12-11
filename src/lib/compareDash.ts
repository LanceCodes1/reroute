import type { Comparison } from "@/lib/comparePrograms";
import type { OutcomeSummary } from "@/lib/programOutcomes";
import type { PathBuilderData } from "@/lib/loadComparison";
import { toLongView } from "@/lib/ari/longViewInput";
import { ifHiredNote } from "@/lib/pathChart/pathTypeNote";
import { formatPacificDate } from "@/lib/formatPacificDate";

// U49: the three boxes above the Compare chart. Every number comes from code that already exists (formatPay via the
// comparison, the outcome counts, the long view's Year 1 total); this only arranges them. No ranking, no winner.

export interface DashItem {
  id: string;
  name: string;
  marker: number; // the chart's path index, for the same color and shape
  value: string; // the one big figure
  detail: string | null; // small words after it, if any
  people: { filled: number; total: number } | null; // R2: Where it led only: one person per counted answer (X filled of Y)
  share: { count: number; total: number } | null; // Dec 10: Where it led only: the counts behind "X of Y", for aboutPercent on hover/tap/focus
}

export interface DashBox {
  title: "Pay now" | "Where it led" | "Projected Year 1";
  note: string | null; // shown once under the title
  legend: string | null; // R2: one line explaining the people row (Where it led only)
  items: DashItem[];
}

const NOT_ENOUGH_REPORTS = "Not enough reports yet.";
export const MAX_PEOPLE = 24; // Lance, Dec 9: more than 24 known answers → words only ("7 of 31"), no people row
const PEOPLE_LEGEND = "Each person is one report with a known answer.";
export const YEAR_ONE_NOTE = "Months 1 to 12, projected from sample data";
const NOT_ENOUGH_INFO = "Not enough info"; // the projection's word for unknown; never $0

function whereItLed(base: { id: string; name: string; marker: number }[], outcome: (OutcomeSummary | undefined)[]): DashBox {
  const items: DashItem[] = base.map((b, i) => {
    const o = outcome[i];
    // Same rule as the outcome card: hidden or incomplete evidence shows no count.
    if (!o || o.hidden || o.jobCount === null || o.knownCount === null || !o.latestExitDate) {
      return { ...b, value: NOT_ENOUGH_REPORTS, detail: null, people: null, share: null };
    }
    // Y people, X filled: unknown answers aren't drawn, so an empty person always means a known "no".
    return {
      ...b,
      value: `${o.jobCount} of ${o.knownCount}`,
      detail: "got a job within 90 days of leaving",
      people: o.knownCount <= MAX_PEOPLE ? { filled: o.jobCount, total: o.knownCount } : null,
      share: { count: o.jobCount, total: o.knownCount },
    };
  });
  return {
    title: "Where it led",
    note: "Got a job within 90 days of leaving",
    legend: items.some((i) => i.people) ? PEOPLE_LEGEND : null, // no people drawn → nothing to explain
    items,
  };
}

export function compareDash(comparison: Comparison, projection: PathBuilderData | null): DashBox[] {
  const pay = comparison.rows.find((r) => r.key === "pay")?.cells ?? [];
  const outcome = comparison.rows.find((r) => r.key === "outcome")?.cells ?? [];
  const longView = projection ? toLongView(projection) : null;

  // Same marker as the chart's line for this program; input order if there is no chart.
  const marker = (id: string, index: number) => {
    const i = projection?.paths.findIndex((p) => p.programId === id) ?? -1;
    return i >= 0 ? i : index;
  };
  const base = comparison.programs.map((p, index) => ({ id: p.id, name: p.name, marker: marker(p.id, index) }));

  return [
    {
      title: "Pay now",
      note: null,
      legend: null,
      items: base.map((b, i) => ({ ...b, value: pay[i] ?? "Not specified", detail: null, people: null, share: null })),
    },
    whereItLed(base, outcome as OutcomeSummary[]),
    {
      title: "Projected Year 1",
      // Says it's a projection; the chart right below carries the full "Projection from sample data — not a promise" label.
      note: YEAR_ONE_NOTE,
      legend: null,
      items: base.map((b) => {
        // A failed projection is a failure, not missing data, so it isn't called "Not enough info".
        if (!longView) return { ...b, value: "Not available right now", detail: null, people: null, share: null };
        const total = longView.paths.find((p) => p.id === b.id)?.year1Total ?? null;
        const note = ifHiredNote(projection?.pathTypes[b.id]);
        return { ...b, name: note ? `${b.name} (${note})` : b.name, value: total ?? NOT_ENOUGH_INFO, detail: null, people: null, share: null };
      }),
    },
  ];
}

// Release 2: the line right under the chart saying where the counts come from. Existing words only: the outcome card's
// footnote, the source kinds from formatSourceLine (without their numbers, so no count is repeated) and the exit month.
export interface CountsSource {
  title: "Where these counts come from";
  approved: string;
  unknown: string;
  programs: { id: string; name: string; marker: number; text: string }[];
}

const SOURCE_KINDS = [
  ["navigatorVerified", "navigator-verified"],
  ["orgConfirmed", "org-confirmed"],
  ["selfReported", "self-reported"],
] as const;

function joinWords(words: string[]): string {
  if (words.length <= 1) return words[0] ?? "";
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

export function countsSource(comparison: Comparison, projection: PathBuilderData | null): CountsSource {
  const outcome = comparison.rows.find((r) => r.key === "outcome")?.cells ?? [];
  return {
    title: "Where these counts come from",
    approved: "Navigator-approved reports from people who left at least 90 days ago.",
    unknown: "Unknown answers aren't counted as no.",
    programs: comparison.programs.map((p, index) => {
      const i = projection?.paths.findIndex((x) => x.programId === p.id) ?? -1;
      const o = outcome[index];
      // Same rule as the outcome card and the Where it led box: no evidence shown when it's hidden or incomplete.
      if (!o || o.hidden || o.jobCount === null || o.knownCount === null || !o.latestExitDate) {
        return { id: p.id, name: p.name, marker: i >= 0 ? i : index, text: "not enough reports yet" };
      }
      const kinds = SOURCE_KINDS.filter(([k]) => (o.verification?.[k] ?? 0) > 0).map(([, w]) => w);
      const who = kinds.length > 0 ? `${joinWords(kinds)}; ` : "";
      return { id: p.id, name: p.name, marker: i >= 0 ? i : index, text: `${who}most recent exit ${formatPacificDate(o.latestExitDate, "month")}` };
    }),
  };
}
