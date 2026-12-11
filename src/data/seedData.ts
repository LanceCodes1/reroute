import type { OutcomeReport, Program } from "@/generated/prisma/client";

// Seed rows leave out the database-managed timestamps; everything else matches the schema.
export type SeedProgram = Omit<Program, "createdAt" | "updatedAt">;
export type SeedReport = Omit<OutcomeReport, "createdAt">;

// Fictional "Sample data" only: no real programs, organizations, or people.
// Noon Pacific on Nov 1 (20:00 UTC), so it displays as Nov 1; midnight UTC would display as Oct 31.
const LAST_CONFIRMED = new Date("2026-11-01T20:00:00Z");

// Fields every sample program shares; each program overrides what differs.
function program(p: Partial<SeedProgram> & Pick<SeedProgram, "id" | "name" | "orgName" | "area" | "shortDescription" | "duration">): SeedProgram {
  return {
    infoUrl: null,
    payType: "not_specified",
    payAmountCents: null,
    payMaxAmountCents: null,
    payPeriod: null,
    payMilestones: null,
    payItems: [],
    payExtras: [],
    conditionsStatus: "unknown",
    conditionsNote: null,
    conditionsSource: null,
    status: "active",
    submittedBy: null, // sample programs are never a participant's flyer
    lastConfirmedAt: LAST_CONFIRMED,
    isSample: true,
    // Path Builder inputs start empty: projections stay unknown until a fill task sets them.
    pathType: null,
    format: null,
    durationDays: null,
    totalHours: null,
    hoursPerWeek: null,
    firstPayAfterDays: null,
    credentialEarned: null,
    wageAfterLowCents: null,
    wageAfterHighCents: null,
    hoursAfterPerWeek: null,
    yearlyGrowthBps: null,
    requirementTags: [],
    whatYouDo: [],
    rules: null,
    verificationStatus: "UNVERIFIED",
    verifiedAt: null,
    ...p,
  };
}

// The original 10 sample programs (F1).
const BASE_PROGRAMS: SeedProgram[] = [
  program({
    id: "prog-cashout-crew",
    name: "CashOut Crew",
    orgName: "Westbrook Community Partners",
    area: "South LA",
    shortDescription: "Start Monday. Paid weekly. No experience needed.",
    duration: "8 weeks",
    payType: "hourly",
    payAmountCents: 2200,
    payMaxAmountCents: 2800,
    conditionsStatus: "confirmed",
    conditionsNote: "Top rate requires perfect weekly attendance",
  }),
  program({
    id: "prog-gold-coast-solar",
    name: "Gold Coast Solar Fellowship",
    orgName: "Harborview Workforce Alliance",
    area: "Long Beach",
    shortDescription: "Install the panels powering LA. Union apprenticeship pathway.",
    duration: "12 weeks",
    payType: "hourly",
    payAmountCents: 2500,
  }),
  program({
    id: "prog-big-rig-academy",
    name: "Big Rig Academy",
    orgName: "Foothill Trades Institute",
    area: "Pomona",
    shortDescription: "Walk out with a license that pays $70K+.",
    duration: "6 weeks",
    payType: "non_cash",
    payItems: ["Class A CDL training ($6,000 value)", "DOT physical"],
  }),
  program({
    id: "prog-next-level-tech",
    name: "Next Level Tech Fellowship",
    orgName: "Bunker Hill Learning Lab",
    area: "Downtown LA",
    shortDescription: "Get paid to learn AI and IT support.",
    duration: "6 months",
    payType: "per_period",
    payAmountCents: 250000,
    payPeriod: "month",
    payExtras: ["laptop"],
  }),
  program({
    id: "prog-harbor-logistics",
    name: "Harbor Logistics Academy",
    orgName: "Pacific Docks Training Council",
    area: "Wilmington",
    shortDescription: "Forklift + OSHA certs. $3K for finishing.",
    duration: "10 weeks",
    payType: "milestone",
    payAmountCents: 300000,
    payMilestones: 3,
  }),
  program({
    id: "prog-studio-crew",
    name: "Studio Crew Pathway",
    orgName: "Magnolia Production Arts Fund",
    area: "Burbank",
    shortDescription: "Behind the scenes of film and TV.",
    duration: "16 weeks",
    payType: "per_period",
    payAmountCents: 75000,
    payPeriod: "week",
    conditionsStatus: "reported",
  }),
  program({
    id: "prog-ridgeline-fire",
    name: "Ridgeline Fire & Trail Crew",
    orgName: "Ridgeline Conservation Corps",
    area: "San Fernando Valley",
    shortDescription: "Wildland fire crew. Pathway to fire agencies.",
    duration: "6 months",
    payType: "per_period",
    payAmountCents: 120000,
    payPeriod: "two_weeks",
    payExtras: ["lunch"],
  }),
  program({
    id: "prog-eastside-culinary",
    name: "Eastside Culinary Collective",
    orgName: "Mariposa Kitchen Project",
    area: "Boyle Heights",
    shortDescription: "Train in a real restaurant kitchen.",
    duration: "12 weeks",
    payType: "total",
    payAmountCents: 400000,
    payMaxAmountCents: 500000,
  }),
  program({
    id: "prog-chair-ready",
    name: "Chair Ready Barber Apprenticeship",
    orgName: "Crenshaw Barber Guild",
    area: "Inglewood",
    shortDescription: "Earn your license. Build your chair.",
    duration: "9 months",
  }),
  program({
    id: "prog-chw-fellowship",
    name: "Community Health Worker Fellowship",
    orgName: "Lakeshore Health Outreach",
    area: "Compton",
    shortDescription: "Help people coming home, like you did.",
    duration: "4 months",
    payType: "hourly",
    payAmountCents: 2000,
  }),
];

// P2: programs added on Dec 3, 2026. Inserted with prisma/seed-p2.ts (insert-if-missing only).
// Noon Pacific on Dec 3 (20:00 UTC): the day these were added, not the original Nov 1 confirm date.
const P2_CONFIRMED = new Date("2026-12-03T20:00:00Z");

export const P2_PROGRAMS: SeedProgram[] = [
  program({
    id: "prog-greenway-landscape",
    name: "Greenway Landscape Crew",
    orgName: "Arroyo Green Jobs Fund",
    area: "Pasadena",
    shortDescription: "Parks and landscaping crew. Paid every Friday.",
    duration: "10 weeks",
    payType: "hourly",
    payAmountCents: 1950,
    payMaxAmountCents: 2150,
    conditionsStatus: "confirmed",
    conditionsNote: "Park sites require a background check",
    lastConfirmedAt: P2_CONFIRMED,
  }),
  program({
    id: "prog-transit-ready",
    name: "Transit Ready Pathway",
    orgName: "Valley Line Mobility Partners",
    area: "Van Nuys",
    shortDescription: "Train for bus operator and maintenance jobs.",
    duration: "14 weeks",
    payType: "per_period",
    payAmountCents: 60000,
    payPeriod: "week",
    payExtras: ["transit pass"],
    conditionsStatus: "reported",
    lastConfirmedAt: P2_CONFIRMED,
  }),
  program({
    id: "prog-sparks-electrical",
    name: "Sparks Electrical Pre-Apprenticeship",
    orgName: "Gateway Electrical Training Trust",
    area: "El Monte",
    shortDescription: "Wiring basics and safety certs. A new cohort finished this fall.",
    duration: "16 weeks",
    payType: "milestone",
    payAmountCents: 240000,
    payMilestones: 4,
    lastConfirmedAt: P2_CONFIRMED,
  }),
  program({
    id: "prog-print-shop",
    name: "Print & Sign Shop Training",
    orgName: "Lincoln Heights Makers Co-op",
    area: "Lincoln Heights",
    shortDescription: "Run the presses and cutters in a working sign shop.",
    duration: "8 weeks",
    payType: "non_cash",
    payItems: ["Forklift certification", "Monthly bus pass"],
    lastConfirmedAt: P2_CONFIRMED,
  }),
  program({
    id: "prog-coastline-hospitality",
    name: "Coastline Hospitality Bridge",
    orgName: "Bayfront Hotel Training Partnership",
    area: "Torrance",
    shortDescription: "Front desk, kitchen, and housekeeping rotations at partner hotels.",
    duration: "12 weeks",
    payType: "per_period",
    payAmountCents: 180000,
    payPeriod: "month",
    conditionsStatus: "confirmed",
    conditionsNote: "Stipend is reduced for months with more than two missed days.",
    lastConfirmedAt: P2_CONFIRMED,
  }),
];

// Data fill (Dec 4, 2026): 4 new programs, inserted with prisma/fill-projection.ts (insert-if-missing).
// Noon Pacific on Dec 4 (20:00 UTC): the day these were added and the projection inputs were checked.
const P3_CONFIRMED = new Date("2026-12-04T20:00:00Z");
const VERIFIED_AT = new Date("2026-12-04T20:00:00Z");

export const P3_PROGRAMS: SeedProgram[] = [
  program({
    id: "prog-peer-support",
    name: "Peer Support Specialist Scholarship",
    orgName: "Riverbend Recovery Institute",
    area: "Lynwood",
    shortDescription: "Get certified to counsel people in recovery. Tuition covered.",
    duration: "6 months, including 240 intern hours",
    payType: "non_cash",
    payItems: ["Tuition covered"],
    lastConfirmedAt: P3_CONFIRMED,
  }),
  program({
    id: "prog-night-aide",
    name: "Overnight Resident Aide",
    orgName: "Hollow Oak Supportive Housing",
    area: "North Hollywood",
    shortDescription: "Overnight shifts at a sober-living residence. Start in two weeks.",
    duration: "Ongoing job",
    payType: "hourly",
    payAmountCents: 2000,
    lastConfirmedAt: P3_CONFIRMED,
  }),
  program({
    id: "prog-studio-assistant",
    name: "Studio Assistant (Part-Time)",
    orgName: "Brightline Stage Co-op",
    area: "Glendale",
    shortDescription: "Part-time help on a working photo and video stage.",
    duration: "Ongoing, part-time",
    payType: "hourly",
    payAmountCents: 1800,
    lastConfirmedAt: P3_CONFIRMED,
  }),
  program({
    id: "prog-block-builders",
    name: "Block Builders Stipend",
    orgName: "Eastgate Neighborhood Works",
    area: "Watts",
    shortDescription: "Paid neighborhood repair crew. First check comes after week 5.",
    duration: "8 weeks",
    payType: "total",
    payAmountCents: 240000,
    conditionsStatus: "confirmed",
    conditionsNote: "First payment arrives after week 5; it covers every week worked",
    lastConfirmedAt: P3_CONFIRMED,
  }),
];

// Path Builder inputs for every sample program, by id. prisma/fill-projection.ts writes these only into
// columns that are still empty in the database; it never overwrites a value.
export const PROJECTION_INPUTS: Record<string, Partial<SeedProgram>> = {
  "prog-cashout-crew": {
    pathType: "PAID_PROGRAM", format: "IN_PERSON", durationDays: 56, hoursPerWeek: 35, firstPayAfterDays: 7,
    wageAfterLowCents: 1800, wageAfterHighCents: 2100, hoursAfterPerWeek: 32, yearlyGrowthBps: 150,
    requirementTags: ["ID_DOCUMENTS"],
    whatYouDo: ["Street and lot cleanup crews", "Paid every Friday from week one"],
    rules: "Two missed shifts in a week ends the placement.",
    verificationStatus: "VERIFIED", verifiedAt: VERIFIED_AT,
  },
  "prog-gold-coast-solar": {
    pathType: "PAID_PROGRAM", format: "IN_PERSON", durationDays: 84, hoursPerWeek: 40, firstPayAfterDays: 14,
    wageAfterLowCents: 2800, wageAfterHighCents: 3400, hoursAfterPerWeek: 40, yearlyGrowthBps: 400,
    requirementTags: ["DRIVERS_LICENSE", "LIFT_50", "GED"], credentialEarned: "Solar installer certificate",
    whatYouDo: ["Roof and ground-mount panel installs", "Safety and wiring basics", "Apprenticeship application help"],
    rules: "Steel-toe boots required on site from day one.",
    verificationStatus: "VERIFIED", verifiedAt: VERIFIED_AT,
  },
  "prog-big-rig-academy": {
    pathType: "TRAINING", format: "IN_PERSON", durationDays: 42, hoursPerWeek: 40,
    wageAfterLowCents: 3000, wageAfterHighCents: 3600, hoursAfterPerWeek: 45, yearlyGrowthBps: 300,
    requirementTags: ["DRIVERS_LICENSE", "BACKGROUND_CHECK", "ID_DOCUMENTS"], credentialEarned: "Class A CDL",
    whatYouDo: ["Classroom permit prep", "Behind-the-wheel yard and road practice", "Road test and job placement"],
    rules: "Must pass the DOT physical before road training starts.",
    verificationStatus: "VERIFIED", verifiedAt: VERIFIED_AT,
  },
  "prog-next-level-tech": {
    pathType: "PAID_PROGRAM", format: "HYBRID", durationDays: 182, hoursPerWeek: 30, firstPayAfterDays: 30,
    wageAfterLowCents: 2200, wageAfterHighCents: 2700, hoursAfterPerWeek: 40, yearlyGrowthBps: 500,
    requirementTags: ["GED"], credentialEarned: "IT support certificate",
    whatYouDo: ["Help-desk and device setup labs", "AI tools for everyday support work", "Mock interviews"],
    rules: "Keep the loaner laptop in working order; it's yours after month 6.",
  },
  "prog-harbor-logistics": {
    pathType: "PAID_PROGRAM", format: "IN_PERSON", durationDays: 70, hoursPerWeek: 30, firstPayAfterDays: 28,
    wageAfterLowCents: 2100, wageAfterHighCents: 2500, hoursAfterPerWeek: 40, yearlyGrowthBps: 250,
    requirementTags: ["LIFT_50", "BACKGROUND_CHECK", "ID_DOCUMENTS"], credentialEarned: "Forklift and OSHA 10 cards",
    whatYouDo: ["Forklift practice in a working yard", "Warehouse safety", "Port employer job fair"],
    rules: "Each $1,000 milestone needs a passed skills check.",
    verificationStatus: "VERIFIED", verifiedAt: VERIFIED_AT,
  },
  "prog-studio-crew": {
    pathType: "PAID_PROGRAM", format: "IN_PERSON", durationDays: 112, hoursPerWeek: 40, firstPayAfterDays: 14,
    wageAfterLowCents: 2000, wageAfterHighCents: 3000, hoursAfterPerWeek: 30, yearlyGrowthBps: 300,
    requirementTags: ["NIGHTS_WEEKENDS", "OWN_CAR"],
    whatYouDo: ["Set building and lighting crews", "Shadow a working production", "Union card guidance"],
    rules: "Call times can start before 6 a.m.",
  },
  "prog-ridgeline-fire": {
    pathType: "PAID_PROGRAM", format: "IN_PERSON", durationDays: 182, hoursPerWeek: 40, firstPayAfterDays: 14,
    wageAfterLowCents: 2400, wageAfterHighCents: 3000, hoursAfterPerWeek: 40, yearlyGrowthBps: 350,
    requirementTags: ["LIFT_50", "DRIVERS_LICENSE", "BACKGROUND_CHECK"], credentialEarned: "Wildland firefighter card",
    whatYouDo: ["Trail and fuel-break crews", "Fire line training", "Pack test practice"],
    rules: "Must pass the pack test by week 4.",
    verificationStatus: "VERIFIED", verifiedAt: VERIFIED_AT,
  },
  "prog-eastside-culinary": {
    pathType: "PAID_PROGRAM", format: "IN_PERSON", durationDays: 84, hoursPerWeek: 30, firstPayAfterDays: 28,
    wageAfterLowCents: 1700, wageAfterHighCents: 1900, hoursAfterPerWeek: 32, yearlyGrowthBps: 150,
    requirementTags: ["TB_TEST", "NIGHTS_WEEKENDS"], credentialEarned: "Food handler card",
    whatYouDo: ["Line cook stations in a real kitchen", "Knife skills and food safety"],
    rules: "Stipend paid in two parts: at week 4 and at graduation.",
  },
  "prog-chair-ready": {
    pathType: "PAID_PROGRAM", format: "IN_PERSON", durationDays: 273, totalHours: 1000,
    wageAfterLowCents: 1800, wageAfterHighCents: 2600, hoursAfterPerWeek: 35, yearlyGrowthBps: 400,
    requirementTags: ["GED", "ID_DOCUMENTS"], credentialEarned: "Barber license",
    whatYouDo: ["Cut under a licensed barber", "Log apprentice hours for the state exam", "Build a client book"],
    rules: "Log every apprentice hour; the license exam needs all 1,000.",
  },
  "prog-chw-fellowship": {
    pathType: "PAID_PROGRAM", format: "HYBRID", durationDays: 122, hoursPerWeek: 32, firstPayAfterDays: 14,
    wageAfterLowCents: 2200, wageAfterHighCents: 2600, hoursAfterPerWeek: 40, yearlyGrowthBps: 300,
    requirementTags: ["BACKGROUND_CHECK", "TB_TEST", "REFERRAL_REQUIRED"], credentialEarned: "Community health worker certificate",
    whatYouDo: ["Outreach with people coming home", "Connect people to health and housing services", "Case notes and privacy basics"],
    rules: "Needs a referral from a reentry navigator or case manager.",
    verificationStatus: "VERIFIED", verifiedAt: VERIFIED_AT,
  },
  "prog-greenway-landscape": {
    pathType: "PAID_PROGRAM", format: "IN_PERSON", durationDays: 70, hoursPerWeek: 30, firstPayAfterDays: 7,
    wageAfterLowCents: 1800, wageAfterHighCents: 2000, hoursAfterPerWeek: 32, yearlyGrowthBps: 150,
    requirementTags: ["BACKGROUND_CHECK", "LIFT_50"],
    whatYouDo: ["Park and trail landscaping", "Irrigation and tool basics"],
    rules: "Crews work outdoors in all weather.",
  },
  "prog-transit-ready": {
    pathType: "PAID_PROGRAM", format: "IN_PERSON", durationDays: 98, hoursPerWeek: 35, firstPayAfterDays: 14,
    wageAfterLowCents: 2400, wageAfterHighCents: 2900, hoursAfterPerWeek: 40, yearlyGrowthBps: 300,
    requirementTags: ["DRIVERS_LICENSE", "BACKGROUND_CHECK", "GED"], credentialEarned: "Class B learner's permit",
    whatYouDo: ["Bus operator training", "Maintenance yard rotations", "Customer service practice"],
    rules: "A clean driving record for the last 3 years is required.",
    verificationStatus: "VERIFIED", verifiedAt: VERIFIED_AT,
  },
  "prog-sparks-electrical": {
    pathType: "PAID_PROGRAM", format: "IN_PERSON", durationDays: 112, hoursPerWeek: 25, firstPayAfterDays: 28,
    wageAfterLowCents: 2200, wageAfterHighCents: 2600, hoursAfterPerWeek: 40, yearlyGrowthBps: 400,
    requirementTags: ["GED", "OWN_CAR"], credentialEarned: "Electrical trainee card",
    whatYouDo: ["Wiring basics in a training lab", "Job-site safety certs"],
    rules: "Milestone pay needs each module passed.",
  },
  "prog-print-shop": {
    pathType: "TRAINING", format: "IN_PERSON", durationDays: 56, hoursPerWeek: 20,
    wageAfterLowCents: 1700, wageAfterHighCents: 2000, hoursAfterPerWeek: 32, yearlyGrowthBps: 200,
    requirementTags: ["LIFT_50"], credentialEarned: "Forklift certification",
    whatYouDo: ["Run presses and vinyl cutters", "Install signs with a crew"],
    rules: "Closed-toe shoes and a monthly bus pass check-in.",
  },
  "prog-coastline-hospitality": {
    pathType: "PAID_PROGRAM", format: "IN_PERSON", durationDays: 84, hoursPerWeek: 32, firstPayAfterDays: 30,
    wageAfterLowCents: 1800, wageAfterHighCents: 2200, hoursAfterPerWeek: 36, yearlyGrowthBps: 200,
    requirementTags: ["BACKGROUND_CHECK", "NIGHTS_WEEKENDS", "TB_TEST"],
    whatYouDo: ["Front desk, kitchen, and housekeeping rotations", "Guest service practice"],
    rules: "Rotations include some weekend shifts.",
  },
  "prog-peer-support": {
    pathType: "TRAINING", format: "HYBRID", durationDays: 182, totalHours: 600,
    wageAfterLowCents: 2400, wageAfterHighCents: 2800, hoursAfterPerWeek: 40, yearlyGrowthBps: 500,
    requirementTags: ["GED", "BACKGROUND_CHECK", "TB_TEST", "REFERRAL_REQUIRED"],
    credentialEarned: "Peer Support Specialist certification",
    whatYouDo: ["Counseling classes two evenings a week", "240 unpaid intern hours at a recovery center", "Certification exam prep"],
    rules: "Intern hours must be finished before the exam.",
    verificationStatus: "VERIFIED", verifiedAt: VERIFIED_AT,
  },
  "prog-night-aide": {
    pathType: "JOB", format: "IN_PERSON", hoursPerWeek: 40, firstPayAfterDays: 14, yearlyGrowthBps: 200,
    requirementTags: ["NIGHTS_WEEKENDS", "BACKGROUND_CHECK", "TB_TEST"],
    whatYouDo: ["Overnight check-ins with residents", "Keep the house calm and safe", "Shift notes for the day staff"],
    rules: "5 overnight shifts a week, 10 p.m. to 6 a.m.",
    verificationStatus: "VERIFIED", verifiedAt: VERIFIED_AT,
  },
  "prog-studio-assistant": {
    pathType: "JOB", format: "IN_PERSON", hoursPerWeek: 16, firstPayAfterDays: 14, yearlyGrowthBps: 300,
    requirementTags: ["OWN_CAR", "NIGHTS_WEEKENDS"],
    whatYouDo: ["Set up lights and backdrops", "Load gear in and out", "Keep the stage clean between shoots"],
    rules: "Shifts are booked a week ahead; some are evenings.",
  },
  "prog-aod-counselor": {
    pathType: "PAID_PROGRAM", format: "HYBRID", durationDays: 182, hoursPerWeek: 24, firstPayAfterDays: 30,
    wageAfterLowCents: 2300, wageAfterHighCents: 2700, hoursAfterPerWeek: 40, yearlyGrowthBps: 400,
    requirementTags: ["GED", "BACKGROUND_CHECK", "TB_TEST"], credentialEarned: "Registered AOD counselor",
    whatYouDo: ["Classes on addiction and recovery", "Supervised practicum hours", "Exam prep for registration"],
    rules: "No more than two missed practicum days a month.",
    verificationStatus: "VERIFIED", verifiedAt: VERIFIED_AT,
  },
  "prog-harm-reduction": {
    pathType: "PAID_PROGRAM", format: "IN_PERSON", durationDays: 14, hoursPerWeek: 30, firstPayAfterDays: 14,
    wageAfterLowCents: 2000, wageAfterHighCents: 2300, hoursAfterPerWeek: 32, yearlyGrowthBps: 250,
    requirementTags: ["REFERRAL_REQUIRED", "TB_TEST"], credentialEarned: "Overdose response trainer certificate",
    whatYouDo: ["Naloxone and overdose response training", "Street outreach shadowing"],
    rules: "Paid in full at the end of week 2.",
  },
  "prog-case-management": {
    pathType: "PAID_PROGRAM", format: "HYBRID", durationDays: 105, hoursPerWeek: 20, firstPayAfterDays: 14,
    wageAfterLowCents: 2200, wageAfterHighCents: 2600, hoursAfterPerWeek: 40, yearlyGrowthBps: 300,
    requirementTags: ["GED", "BACKGROUND_CHECK", "DRIVERS_LICENSE"],
    whatYouDo: ["Intake calls and service referrals", "Shadow home visits", "Case notes basics"],
    rules: "Some home visits need your own transportation.",
  },
  "prog-community-navigator": {
    pathType: "PAID_PROGRAM", format: "IN_PERSON", durationDays: 365, hoursPerWeek: 32, firstPayAfterDays: 30,
    wageAfterLowCents: 2400, wageAfterHighCents: 2800, hoursAfterPerWeek: 40, yearlyGrowthBps: 350,
    requirementTags: ["REFERRAL_REQUIRED", "BACKGROUND_CHECK", "COUNTY_RESIDENT"],
    credentialEarned: "Community navigator certificate",
    whatYouDo: ["Walk neighbors through ID, benefits, and housing steps", "Weekly team training", "Build a neighborhood resource map"],
    rules: "Year-long commitment with a monthly supervisor check-in.",
    verificationStatus: "VERIFIED", verifiedAt: VERIFIED_AT,
  },
  "prog-credible-messenger": {
    pathType: "PAID_PROGRAM", format: "IN_PERSON", durationDays: 84, hoursPerWeek: 12, firstPayAfterDays: 14,
    wageAfterLowCents: 2000, wageAfterHighCents: 2400, hoursAfterPerWeek: 24, yearlyGrowthBps: 250,
    requirementTags: ["BACKGROUND_CHECK", "REFERRAL_REQUIRED", "NIGHTS_WEEKENDS"], credentialEarned: "Youth mentor certificate",
    whatYouDo: ["Mentor training two evenings a week", "Co-lead youth circles", "Safety and de-escalation basics"],
    rules: "Sessions are evenings and some Saturdays.",
  },
  "prog-ev-charger": {
    pathType: "PAID_PROGRAM", format: "IN_PERSON", durationDays: 126, hoursPerWeek: 40, firstPayAfterDays: 14,
    wageAfterLowCents: 3400, wageAfterHighCents: 4000, hoursAfterPerWeek: 40, yearlyGrowthBps: 450,
    requirementTags: ["DRIVERS_LICENSE", "GED", "LIFT_50"], credentialEarned: "EV charging station technician certificate",
    whatYouDo: ["Install and test Level 2 chargers", "Electrical safety and code basics", "Ride-alongs with service techs"],
    rules: "A basic math check in week 1.",
    verificationStatus: "VERIFIED", verifiedAt: VERIFIED_AT,
  },
  "prog-block-builders": {
    pathType: "PAID_PROGRAM", format: "IN_PERSON", durationDays: 56, hoursPerWeek: 25, firstPayAfterDays: 35,
    wageAfterLowCents: 1900, wageAfterHighCents: 2200, hoursAfterPerWeek: 32, yearlyGrowthBps: 250,
    requirementTags: ["ID_DOCUMENTS", "COUNTY_RESIDENT", "LIFT_50"],
    whatYouDo: ["Fix porches, fences, and sidewalks", "Basic carpentry and tool safety"],
    rules: "Bring an ID and proof of address to the first day.",
  },
};

// P4 (Dec 4, 2026): 6 more fictional orgs with real job titles. Inserted with prisma/fill-projection.ts.
export const P4_PROGRAMS: SeedProgram[] = [
  program({
    id: "prog-aod-counselor",
    name: "AOD Counselor Training",
    orgName: "Crescent Valley Counseling Institute",
    area: "Gardena",
    shortDescription: "Paid training to become a registered alcohol and drug counselor.",
    duration: "6 months",
    payType: "per_period",
    payAmountCents: 150000,
    payPeriod: "month",
    lastConfirmedAt: P3_CONFIRMED,
  }),
  program({
    id: "prog-harm-reduction",
    name: "Harm Reduction Specialist Training",
    orgName: "Open Door Outreach Collective",
    area: "Westlake",
    shortDescription: "Two-week paid training in overdose prevention and street outreach.",
    duration: "2 weeks",
    payType: "total",
    payAmountCents: 80000,
    lastConfirmedAt: P3_CONFIRMED,
  }),
  program({
    id: "prog-case-management",
    name: "Case Management Internship",
    orgName: "Northgate Family Services",
    area: "Pacoima",
    shortDescription: "Paid internship helping a case manager connect families to services.",
    duration: "15 weeks, part-time",
    payType: "hourly",
    payAmountCents: 1900,
    lastConfirmedAt: P3_CONFIRMED,
  }),
  program({
    id: "prog-community-navigator",
    name: "Community Navigator Fellowship",
    orgName: "Lantern Street Collaborative",
    area: "San Pedro",
    shortDescription: "Year-long paid fellowship guiding neighbors through reentry services.",
    duration: "12 months",
    payType: "per_period",
    payAmountCents: 220000,
    payPeriod: "month",
    lastConfirmedAt: P3_CONFIRMED,
  }),
  program({
    id: "prog-credible-messenger",
    name: "Youth Mentor / Credible Messenger Training",
    orgName: "Second Wind Mentoring Circle",
    area: "South Gate",
    shortDescription: "Part-time paid training to mentor young people as a credible messenger.",
    duration: "12 weeks, evenings",
    payType: "hourly",
    payAmountCents: 2100,
    lastConfirmedAt: P3_CONFIRMED,
  }),
  program({
    id: "prog-ev-charger",
    name: "EV Charger Technician Apprenticeship",
    orgName: "Sunline Electric Training Center",
    area: "Carson",
    shortDescription: "Install and repair EV chargers. Paid apprenticeship with a strong wage after.",
    duration: "18 weeks",
    payType: "hourly",
    payAmountCents: 2200,
    lastConfirmedAt: P3_CONFIRMED,
  }),
];

export const SEED_PROGRAMS: SeedProgram[] = [...BASE_PROGRAMS, ...P2_PROGRAMS, ...P3_PROGRAMS, ...P4_PROGRAMS].map((p) => ({
  ...p,
  ...PROJECTION_INPUTS[p.id],
}));

// Lance's demo story: quick cash that fades, training that climbs, and a steady job.
export const DEMO_TRIO: string[] = ["prog-cashout-crew", "prog-night-aide", "prog-peer-support"];

type Job = SeedReport["jobWithin90Days"];
type Status = SeedReport["status"];
type Verif = SeedReport["verification"];

interface ReportGroup {
  job: Job;
  count: number;
  status?: Status; // defaults to approved
  verification?: Verif; // defaults to self_reported
  tooEarly?: boolean; // exit in the last 90-day window instead of matured
  leftEarlyMonth?: number; // only on reports without a job (one report, one stop)
  jobEndedMonth?: number; // only on reports with a job
}

const DAY_MS = 24 * 60 * 60 * 1000;
const REVIEWED_AT = new Date("2026-11-20T00:00:00Z");

// Matured exits spread over 2026-02-01 to 2026-07-31; too-early exits over 2026-10-15 to 2026-11-15.
function exitDate(tooEarly: boolean, programIndex: number, n: number): Date {
  const start = Date.UTC(2026, tooEarly ? 9 : 1, tooEarly ? 15 : 1);
  const offsetDays = tooEarly ? (programIndex * 7 + n * 9) % 32 : (programIndex * 37 + n * 23) % 181;
  return new Date(start + offsetDays * DAY_MS);
}

// Expands compact groups into report rows with fixed ids like "rep-cashout-01".
function reports(programId: string, slug: string, programIndex: number, groups: ReportGroup[]): SeedReport[] {
  const rows: SeedReport[] = [];
  let n = 0;
  for (const g of groups) {
    for (let i = 0; i < g.count; i++) {
      n++;
      const status = g.status ?? "approved";
      rows.push({
        id: `rep-${slug}-${String(n).padStart(2, "0")}`,
        programId,
        exitDate: exitDate(g.tooEarly ?? false, programIndex, n),
        jobWithin90Days: g.job,
        status,
        verification: g.verification ?? "self_reported",
        reporterId: null,
        submitterHash: null,
        reviewedAt: status === "pending" ? null : REVIEWED_AT,
        reviewedBy: null,
        rejectionReason: null,
        leftEarlyMonth: g.leftEarlyMonth ?? null,
        jobEndedMonth: g.jobEndedMonth ?? null,
        isSample: true,
      });
    }
  }
  return rows;
}

const BASE_REPORTS: SeedReport[] = [
  // 2 of 11
  ...reports("prog-cashout-crew", "cashout", 1, [
    { job: "yes", count: 1, jobEndedMonth: 3 },
    { job: "yes", count: 1 },
    { job: "no", count: 3, leftEarlyMonth: 1 },
    { job: "no", count: 1, leftEarlyMonth: 2 },
    { job: "no", count: 5 },
  ]),
  // 8 of 10
  ...reports("prog-gold-coast-solar", "solar", 2, [
    { job: "yes", count: 1, jobEndedMonth: 8 },
    { job: "yes", count: 4 },
    { job: "yes", count: 3, verification: "navigator_verified" },
    { job: "no", count: 1 },
    { job: "no", count: 1, verification: "navigator_verified" },
  ]),
  // 6 of 7
  ...reports("prog-big-rig-academy", "bigrig", 3, [
    { job: "yes", count: 6, verification: "navigator_verified" },
    { job: "no", count: 1, verification: "navigator_verified" },
  ]),
  // hidden: 2 matured known answers, the rest too early
  ...reports("prog-next-level-tech", "tech", 4, [
    { job: "yes", count: 1 },
    { job: "no", count: 1 },
    { job: "yes", count: 2, tooEarly: true },
    { job: "unknown", count: 2, tooEarly: true },
  ]),
  // 5 of 9
  ...reports("prog-harbor-logistics", "harbor", 5, [
    { job: "yes", count: 1, jobEndedMonth: 6 },
    { job: "yes", count: 4 },
    { job: "no", count: 1, leftEarlyMonth: 1 },
    { job: "no", count: 3 },
  ]),
  // 3 of 8 (plus 1 unknown)
  ...reports("prog-studio-crew", "studio", 6, [
    { job: "yes", count: 1, jobEndedMonth: 4 },
    { job: "yes", count: 2 },
    { job: "no", count: 2, leftEarlyMonth: 2 },
    { job: "no", count: 3 },
    { job: "unknown", count: 1 },
  ]),
  // 6 of 8
  ...reports("prog-ridgeline-fire", "ridgeline", 7, [
    { job: "yes", count: 6, verification: "org_confirmed" },
    { job: "no", count: 2, verification: "org_confirmed" },
  ]),
  // 0 of 5
  ...reports("prog-eastside-culinary", "culinary", 8, [
    { job: "no", count: 2, leftEarlyMonth: 2 },
    { job: "no", count: 3 },
  ]),
  // 4 of 6; pending and rejected reports must not count
  ...reports("prog-chair-ready", "chair", 9, [
    { job: "yes", count: 4 },
    { job: "no", count: 2 },
    { job: "yes", count: 2, status: "pending" },
    { job: "yes", count: 1, status: "rejected" },
  ]),
  // 5 of 7 (plus 3 unknown)
  ...reports("prog-chw-fellowship", "chw", 10, [
    { job: "yes", count: 5, verification: "navigator_verified" },
    { job: "no", count: 2, verification: "navigator_verified" },
    { job: "unknown", count: 3, verification: "navigator_verified" },
  ]),
];

// P2 reports: every row points at a P2 program, so inserting them never changes an existing program's numbers.
export const P2_REPORTS: SeedReport[] = [
  // 2 of 9 (weak)
  ...reports("prog-greenway-landscape", "greenway", 11, [
    { job: "yes", count: 2 },
    { job: "no", count: 2, leftEarlyMonth: 1 },
    { job: "no", count: 1, leftEarlyMonth: 2 },
    { job: "no", count: 4 },
  ]),
  // 7 of 8 (strong, plus 1 unknown)
  ...reports("prog-transit-ready", "transit", 12, [
    { job: "yes", count: 7, verification: "org_confirmed" },
    { job: "no", count: 1, verification: "org_confirmed" },
    { job: "unknown", count: 1, verification: "org_confirmed" },
  ]),
  // hidden: new cohort, 1 matured answer, the rest too early
  ...reports("prog-sparks-electrical", "sparks", 13, [
    { job: "yes", count: 1 },
    { job: "yes", count: 2, tooEarly: true },
    { job: "no", count: 1, tooEarly: true },
    { job: "unknown", count: 1, tooEarly: true },
  ]),
  // hidden: only 2 known answers (plus 1 unknown), nothing too early
  ...reports("prog-print-shop", "print", 14, [
    { job: "yes", count: 1 },
    { job: "no", count: 1 },
    { job: "unknown", count: 1 },
  ]),
  // 4 of 7, 2 still in their 90-day window; the pending report must not count
  ...reports("prog-coastline-hospitality", "coastline", 15, [
    { job: "yes", count: 2, verification: "navigator_verified" },
    { job: "yes", count: 2 },
    { job: "no", count: 1, leftEarlyMonth: 2 },
    { job: "no", count: 2 },
    { job: "yes", count: 2, tooEarly: true },
    { job: "yes", count: 1, status: "pending" },
  ]),
];

// P3 reports: every row points at a new P3 program.
export const P3_REPORTS: SeedReport[] = [
  // 7 of 8 (+1 unknown); one left in month 2, one lost the job 9 months after finishing
  ...reports("prog-peer-support", "counselor", 16, [
    { job: "yes", count: 3, verification: "navigator_verified" },
    { job: "yes", count: 3 },
    { job: "yes", count: 1, jobEndedMonth: 9 },
    { job: "no", count: 1, leftEarlyMonth: 2 },
    { job: "unknown", count: 1 },
  ]),
  // job path: 6 of 7 kept it 90 days; one left at month 5
  ...reports("prog-night-aide", "nightaide", 17, [
    { job: "yes", count: 5, verification: "org_confirmed" },
    { job: "yes", count: 1, jobEndedMonth: 5 },
    { job: "no", count: 1 },
  ]),
  // job path: 3 of 4 (+1 unknown)
  ...reports("prog-studio-assistant", "studioasst", 18, [
    { job: "yes", count: 3 },
    { job: "no", count: 1 },
    { job: "unknown", count: 1 },
  ]),
  // 3 of 5 (+1 unknown); one left in month 1, before the late first check
  ...reports("prog-block-builders", "blockbuilders", 19, [
    { job: "yes", count: 3 },
    { job: "no", count: 1, leftEarlyMonth: 1 },
    { job: "no", count: 1 },
    { job: "unknown", count: 1 },
  ]),
];

// P4 reports: every row points at a P4 program; each mixes hired, no job yet, and left early.
export const P4_REPORTS: SeedReport[] = [
  // 3 of 6; one left in month 3
  ...reports("prog-aod-counselor", "aod", 20, [
    { job: "yes", count: 2, verification: "navigator_verified" },
    { job: "yes", count: 1 },
    { job: "no", count: 2 },
    { job: "no", count: 1, leftEarlyMonth: 3 },
  ]),
  // 2 of 5; one left in month 1
  ...reports("prog-harm-reduction", "harmred", 21, [
    { job: "yes", count: 2 },
    { job: "no", count: 2 },
    { job: "no", count: 1, leftEarlyMonth: 1 },
  ]),
  // 3 of 5; one lost the job 4 months after finishing; one left in month 2
  ...reports("prog-case-management", "casemgmt", 22, [
    { job: "yes", count: 2 },
    { job: "yes", count: 1, jobEndedMonth: 4 },
    { job: "no", count: 1 },
    { job: "no", count: 1, leftEarlyMonth: 2 },
  ]),
  // 4 of 6; one left in month 5
  ...reports("prog-community-navigator", "navigator", 23, [
    { job: "yes", count: 3, verification: "org_confirmed" },
    { job: "yes", count: 1 },
    { job: "no", count: 1 },
    { job: "no", count: 1, leftEarlyMonth: 5 },
  ]),
  // 3 of 5; one left in month 1
  ...reports("prog-credible-messenger", "messenger", 24, [
    { job: "yes", count: 3 },
    { job: "no", count: 1 },
    { job: "no", count: 1, leftEarlyMonth: 1 },
  ]),
  // 4 of 6; one left in month 2
  ...reports("prog-ev-charger", "evcharger", 25, [
    { job: "yes", count: 3, verification: "navigator_verified" },
    { job: "yes", count: 1 },
    { job: "no", count: 1 },
    { job: "no", count: 1, leftEarlyMonth: 2 },
  ]),
];

export const SEED_REPORTS: SeedReport[] = [...BASE_REPORTS, ...P2_REPORTS, ...P3_REPORTS, ...P4_REPORTS];
