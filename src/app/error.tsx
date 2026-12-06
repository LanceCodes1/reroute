"use client";

import { PageShell } from "@/components/PageShell";
import { SecondaryLink, StateMessage } from "@/components/StateMessage";
import { TryAgainButton } from "@/components/TryAgainButton";

// Catch-all for a page that can't be built (Stack, Routes, About, and anything without its own error page).
export default function RootError({ retry }: { retry: () => void }) {
  return (
    <PageShell width="reading">
      <StateMessage
        title="Something went wrong on our side."
        alert
        actions={
          <>
            <TryAgainButton onClick={retry} />
            <SecondaryLink href="/">Go to the home page</SecondaryLink>
          </>
        }
      >
        <p>Nothing you did caused this. Try again in a moment.</p>
      </StateMessage>
    </PageShell>
  );
}
