import type { Comparison } from "@/lib/comparePrograms";
import type { PathBuilderData } from "@/lib/loadComparison";
import { toLongView } from "@/lib/ari/longViewInput";
import { ifHiredNote } from "@/lib/pathChart/pathTypeNote";

// U49: the three boxes above the Compare chart. Every number comes from code that already exists (formatPay via the
// comparison, the outcome counts, the long view's Year 1 total); this only arranges them. No ranking, no winner.

export interface DashItem {
  id: string;
  name: string;
  marker: number; // the chart's path index, for the same color and shape
  value: string; // the one big figure
  detail: string | null; // small words after it, if any
}

export interface DashBox {
  title: "Pay now" | "Where it led" | "Projected Year 1";
  note: string | null; // shown once under the title
  items: DashItem[];
}

const NOT_ENOUGH_REPORTS = "Not enough reports yet.";
export const YEAR_ONE_NOTE = "Months 1 to 12, projected from sample data";
const NOT_ENOUGH_INFO = "Not enough info"; // the projection's word for unknown; never $0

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
      items: base.map((b, i) => ({ ...b, value: pay[i] ?? "Not specified", detail: null })),
    },
    {
      title: "Where it led",
      note: "Got a job within 90 days of leaving",
      items: base.map((b, i) => {
        const o = outcome[i];
        // Same rule as the outcome card: hidden or incomplete evidence shows no count.
        if (!o || o.hidden || o.jobCount === null || o.knownCount === null || !o.latestExitDate) {
          return { ...b, value: NOT_ENOUGH_REPORTS, detail: null };
        }
        return { ...b, value: `${o.jobCount} of ${o.knownCount}`, detail: "got a job within 90 days of leaving" };
      }),
    },
    {
      title: "Projected Year 1",
      // Says it's a projection; the chart right below carries the full "Projection from sample data — not a promise" label.
      note: YEAR_ONE_NOTE,
      items: base.map((b) => {
        // A failed projection is a failure, not missing data, so it isn't called "Not enough info".
        if (!longView) return { ...b, value: "Not available right now", detail: null };
        const total = longView.paths.find((p) => p.id === b.id)?.year1Total ?? null;
        const note = ifHiredNote(projection?.pathTypes[b.id]);
        return { ...b, name: note ? `${b.name} (${note})` : b.name, value: total ?? NOT_ENOUGH_INFO, detail: null };
      }),
    },
  ];
}
