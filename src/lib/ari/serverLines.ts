import type { AriInput } from "@/lib/ari/ariInput";
import { fallbackAnswer } from "@/lib/ari/fallbackAnswer";

// U33 part 2: code owns each path's stops and effort. They are the backup answer's lines, filled in before
// checkAriAnswer runs, so the check still covers every field. Text that isn't an answer is left for the check to reject.
export function withServerLines(raw: string, input: AriInput): string {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return raw;
  }
  const paths = (parsed as { paths?: unknown })?.paths;
  if (!Array.isArray(paths)) return raw;
  const lines = new Map(fallbackAnswer(input).paths.map((p) => [p.id, p]));
  const filled = paths.map((p) => {
    const own = p && typeof p === "object" ? lines.get((p as { id?: unknown }).id as string) : undefined;
    return own ? { ...p, stops: own.stops, effort: own.effort } : p;
  });
  return JSON.stringify({ ...(parsed as object), paths: filled });
}
