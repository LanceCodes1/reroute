export type RouteMonthKind = "program" | "job" | "none";

export type RouteMonth = {
  month: number; // 1–12, months since coming home
  kind: RouteMonthKind;
  programIds: string[]; // seeded program ids; empty for job/none months
  incomeCents: number; // integer cents earned that month
  note: string;
};

export type Route = {
  id: string;
  name: string; // the road, e.g. "Stipend chaser"
  personName: string; // fictional
  tagline: string;
  months: RouteMonth[];
};

export type RouteEnding = "job" | "no_job" | "in_training";
