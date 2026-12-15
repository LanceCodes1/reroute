// Demo Day review props (Lance, Dec 14, 2026): fixed items on prod that must stay pending so the review step can be
// demoed again and again. Approve, Reject (including withdrawing your own flyer) and Retire on these never write;
// the navigator sees DEMO_LINE instead. Code only: no database or schema change.
export const DEMO_PROGRAM_IDS: readonly string[] = ["cmxmb5gbl000002mfvmw3nhss"]; // the Sunline flyer (pending)
export const DEMO_REPORT_IDS: readonly string[] = ["rep-chair-07", "rep-chair-08", "rep-coastline-10"]; // pending reports

export const DEMO_LINE = "Demo item: kept for the demo, nothing changed.";

const clean = (id: unknown) => (typeof id === "string" ? id.trim() : "");
export const isDemoProgram = (id: string) => DEMO_PROGRAM_IDS.includes(clean(id));
export const isDemoReport = (id: string) => DEMO_REPORT_IDS.includes(clean(id));
