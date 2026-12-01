export type PacificDateStyle = "day" | "month";

// Pacific calendar dates, so a UTC instant after midnight UTC still shows the Pacific day.
const DAY_FORMAT = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Los_Angeles",
  year: "numeric",
  month: "short",
  day: "numeric",
});
const MONTH_FORMAT = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Los_Angeles",
  year: "numeric",
  month: "short",
});

// Formats a UTC instant as a Pacific calendar date: "Nov 1, 2026" (day) or "Jul 2026" (month).
export function formatPacificDate(date: Date, style: PacificDateStyle): string {
  if (Number.isNaN(date.getTime())) throw new Error("formatPacificDate: invalid Date");
  return (style === "day" ? DAY_FORMAT : MONTH_FORMAT).format(date);
}
