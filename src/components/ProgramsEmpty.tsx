import { PrimaryLink, StateMessage } from "@/components/StateMessage";

// The list is empty (no active programs yet).
export function ProgramsEmpty() {
  return (
    <StateMessage title="No programs to show yet." headingLevel={2} actions={<PrimaryLink href="/">Go to the home page</PrimaryLink>}>
      <p>Programs are added by navigators. Check back soon.</p>
    </StateMessage>
  );
}
