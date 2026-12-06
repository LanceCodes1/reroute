"use client";

import { PageShell } from "@/components/PageShell";
import { SecondaryLink, StateMessage } from "@/components/StateMessage";
import { TryAgainButton } from "@/components/TryAgainButton";

// Shown when the comparison cannot be loaded.
export default function CompareError({ reset }: { reset: () => void }) {
  return (
    <PageShell width="wide">
      <StateMessage
        title="We couldn't load this comparison."
        alert
        actions={
          <>
            <TryAgainButton onClick={reset} />
            <SecondaryLink href="/programs">Choose programs</SecondaryLink>
          </>
        }
      >
        <p>That&apos;s on our side. Try again in a moment.</p>
      </StateMessage>
    </PageShell>
  );
}
