import { PAGE_HEADING } from "@/lib/pageHeading";

// The /programs heading and the first-time tip under it (Lance's words, Dec 7).
export function ProgramsHeader() {
  return (
    <>
      <h1 className={`title-glow ${PAGE_HEADING}`}>Programs</h1>
      <p className="-mt-3 text-base text-foreground">Check Compare on 2 or 3 programs to see where each one led.</p>
    </>
  );
}
