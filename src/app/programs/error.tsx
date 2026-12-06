"use client";

import { PageShell } from "@/components/PageShell";
import { SecondaryLink, StateMessage } from "@/components/StateMessage";
import { TryAgainButton } from "@/components/TryAgainButton";

// Shown when the whole list cannot load; per-card outcome errors are handled inside the card.
export default function ProgramsError({ reset }: { reset: () => void }) {
  return (
    <PageShell width="wide">
      <StateMessage
        title="We couldn't load the programs."
        alert
        actions={
          <>
            <TryAgainButton onClick={reset} />
            <SecondaryLink href="/">Go to the home page</SecondaryLink>
          </>
        }
      >
        <p>That&apos;s on our side. Try again in a moment.</p>
      </StateMessage>
    </PageShell>
  );
}
