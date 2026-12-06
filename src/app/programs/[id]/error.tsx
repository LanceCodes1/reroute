"use client";

import { PageShell } from "@/components/PageShell";
import { SecondaryLink, StateMessage } from "@/components/StateMessage";
import { TryAgainButton } from "@/components/TryAgainButton";

// Shown when the program cannot be loaded.
export default function ProgramDetailError({ retry }: { retry: () => void }) {
  return (
    <PageShell width="reading">
      <StateMessage
        title="We couldn't load this program."
        alert
        actions={
          <>
            <TryAgainButton onClick={retry} />
            <SecondaryLink href="/programs">See all programs</SecondaryLink>
          </>
        }
      >
        <p>That&apos;s on our side. Try again in a moment.</p>
      </StateMessage>
    </PageShell>
  );
}
