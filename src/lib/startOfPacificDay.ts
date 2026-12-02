const PARTS = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Los_Angeles",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  hourCycle: "h23",
});

function pacificParts(date: Date) {
  const get = (type: string) => Number(PARTS.formatToParts(date).find((p) => p.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour") };
}

// UTC instant of 00:00 Pacific on the Pacific calendar day containing `now` (for daily limits).
// DST switches at 2 a.m., so midnight is always UTC−8 or UTC−7; pick the offset whose Pacific hour is 0.
export function startOfPacificDay(now: Date): Date {
  if (Number.isNaN(now.getTime())) throw new Error("startOfPacificDay: invalid Date");
  const { year, month, day } = pacificParts(now);
  for (const offsetHours of [8, 7]) {
    const candidate = new Date(Date.UTC(year, month - 1, day, offsetHours));
    const p = pacificParts(candidate);
    if (p.hour === 0 && p.day === day && p.month === month && p.year === year) return candidate;
  }
  throw new Error("startOfPacificDay: no Pacific midnight found");
}
