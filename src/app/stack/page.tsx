import { Suspense } from "react";
import { connection } from "next/server";
import { PageShell } from "@/components/PageShell";
import { StackBuilder } from "@/components/StackBuilder";
import { loadStackOptions } from "@/lib/loadStackOptions";

// Request-time: programs and projections are read per visit, inside Suspense (cacheComponents is on).
async function StackLoader() {
  await connection();
  const loaded = await loadStackOptions();
  if (loaded.kind === "unavailable") {
    return <p className="text-muted-foreground">Programs couldn&apos;t load right now. Refresh the page and try again.</p>;
  }
  return <StackBuilder options={loaded.options} />;
}

export default function StackPage() {
  return (
    <PageShell width="wide">
      <p className="rounded-lg border bg-card px-4 py-2 text-sm text-muted-foreground">Sample data, not real opportunities.</p>
      <header className="flex flex-col gap-2">
        <h1 className="font-heading text-3xl font-semibold text-primary">Build my stack</h1>
        <p className="text-muted-foreground">
          Pick two programs and the month you&apos;d start each one. See one money line for your first year home: the first
          program until the second one takes over.
        </p>
      </header>
      <Suspense fallback={<p className="text-muted-foreground">Loading programs…</p>}>
        <StackLoader />
      </Suspense>
    </PageShell>
  );
}
