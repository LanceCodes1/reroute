"use client";

import { Button } from "@/components/ui/button";

// Shown when the whole list cannot load; per-card outcome errors are handled inside the card.
export default function ProgramsError({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-start gap-4 bg-background px-4 py-8">
      <p role="alert" className="text-foreground">
        We couldn&apos;t load programs right now. Try again.
      </p>
      <Button onClick={reset}>Retry</Button>
    </main>
  );
}
