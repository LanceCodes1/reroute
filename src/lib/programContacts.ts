// U51 (Lance, Dec 8): a made-up contact for each sample program, kept in code by program id (no database change).
// Every one is fictional: a staff role (never a person's name), a 555-0100 to 555-0199 phone number (reserved for
// fiction), and an email at a .example address (reserved, never deliverable). Shown as plain text, labeled sample.
export type ProgramContact = { role: string; phone: string; email: string };

export const SAMPLE_CONTACT_LABEL = "Sample contact, not real";
export const NO_CONTACT_TEXT = "Contact not listed yet.";

export const PROGRAM_CONTACTS: Record<string, ProgramContact> = {
  "prog-cashout-crew": { role: "Intake coordinator", phone: "555-0101", email: "intake@westbrook-partners.example" },
  "prog-gold-coast-solar": { role: "Fellowship coordinator", phone: "555-0102", email: "solar@harborview-workforce.example" },
  "prog-big-rig-academy": { role: "Admissions advisor", phone: "555-0103", email: "admissions@foothill-trades.example" },
  "prog-next-level-tech": { role: "Program coordinator", phone: "555-0104", email: "fellowship@bunkerhill-lab.example" },
  "prog-harbor-logistics": { role: "Enrollment specialist", phone: "555-0105", email: "enroll@pacific-docks.example" },
  "prog-studio-crew": { role: "Pathway coordinator", phone: "555-0106", email: "crew@magnolia-arts.example" },
  "prog-ridgeline-fire": { role: "Crew recruiter", phone: "555-0107", email: "recruit@ridgeline-corps.example" },
  "prog-eastside-culinary": { role: "Kitchen program lead", phone: "555-0108", email: "kitchen@mariposa-project.example" },
  "prog-chair-ready": { role: "Apprenticeship coordinator", phone: "555-0109", email: "apprentice@crenshaw-guild.example" },
  "prog-chw-fellowship": { role: "Outreach coordinator", phone: "555-0110", email: "fellows@lakeshore-outreach.example" },
  "prog-greenway-landscape": { role: "Crew supervisor", phone: "555-0111", email: "crew@arroyo-green.example" },
  "prog-transit-ready": { role: "Training coordinator", phone: "555-0112", email: "training@valley-line.example" },
  "prog-sparks-electrical": { role: "Pre-apprenticeship advisor", phone: "555-0113", email: "sparks@gateway-electrical.example" },
  "prog-print-shop": { role: "Shop coordinator", phone: "555-0114", email: "shop@lincoln-makers.example" },
  "prog-coastline-hospitality": { role: "Bridge program advisor", phone: "555-0115", email: "bridge@bayfront-training.example" },
  "prog-peer-support": { role: "Scholarship coordinator", phone: "555-0116", email: "scholarships@riverbend-institute.example" },
  "prog-night-aide": { role: "Hiring coordinator", phone: "555-0117", email: "jobs@hollow-oak.example" },
  "prog-studio-assistant": { role: "Studio manager", phone: "555-0118", email: "studio@brightline-stage.example" },
  "prog-block-builders": { role: "Stipend program lead", phone: "555-0119", email: "builders@eastgate-works.example" },
  "prog-aod-counselor": { role: "Admissions coordinator", phone: "555-0120", email: "admissions@crescent-valley.example" },
  "prog-harm-reduction": { role: "Training coordinator", phone: "555-0121", email: "training@open-door.example" },
  "prog-case-management": { role: "Internship coordinator", phone: "555-0122", email: "interns@northgate-family.example" },
  "prog-community-navigator": { role: "Fellowship coordinator", phone: "555-0123", email: "fellows@lantern-street.example" },
  "prog-credible-messenger": { role: "Mentor program lead", phone: "555-0124", email: "mentors@second-wind.example" },
  "prog-ev-charger": { role: "Apprenticeship advisor", phone: "555-0125", email: "apprentice@sunline-training.example" },
};

// A program added later (by a navigator) has none until one is written here.
export function contactFor(programId: string): ProgramContact | null {
  return Object.hasOwn(PROGRAM_CONTACTS, programId) ? PROGRAM_CONTACTS[programId] : null;
}
