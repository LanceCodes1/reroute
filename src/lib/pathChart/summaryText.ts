import { ifHiredNote } from "@/lib/pathChart/pathTypeNote";
import type { PathProjection, PathSummary } from "@/lib/projection/types";

function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

// "Most money now · Most in year one · Most long-term" (Lance's U24 wording; the paths that earn most today, over
// Year 1, and at Year 5). Ties list every path; no best, no score.
// JOB paths get "(if hired)" because their projection skips the hire rate.
export function summaryItems(
  summary: PathSummary,
  paths: PathProjection[],
  pathTypes: Record<string, string | null> = {},
): { label: string; value: string }[] {
  const nameOf = (id: string) => {
    const name = paths.find((p) => p.programId === id)?.name ?? id;
    const note = ifHiredNote(pathTypes[id]);
    return note ? `${name} (${note})` : name;
  };
  const names = (ids: string[]) => joinNames(ids.map(nameOf));
  const value = (ids: string[]) => (ids.length === 0 ? "Not enough info" : names(ids));
  return [
    { label: "Most money now", value: value(summary.mostToday) },
    { label: "Most in year one", value: value(summary.mostAtYear1) },
    { label: "Most long-term", value: value(summary.mostAtYear5) },
  ];
}
