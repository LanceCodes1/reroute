import { Suspense } from "react";
import { connection } from "next/server";
import { PageShell } from "@/components/PageShell";
import { StackBuilder } from "@/components/StackBuilder";
import { StackUnavailable } from "@/components/StackUnavailable";
import { loadStackOptions } from "@/lib/loadStackOptions";

// Request-time: programs and projections are read per visit, inside Suspense (cacheComponents is on).
// U46: /stack?ids=a,b(,c) from Compare's "Stack these". Shown, not saved, until the person changes something.
async function StackLoader({ searchParams }: { searchParams: Promise<{ ids?: string | string[] }> }) {
  await connection();
  const raw = (await searchParams).ids;
  const initialIds = (Array.isArray(raw) ? raw.join(",") : (raw ?? "")).split(",").map((s) => s.trim()).filter(Boolean).slice(0, 10);
  const loaded = await loadStackOptions();
  if (loaded.kind === "unavailable") {
    return <StackUnavailable />;
  }
  return <StackBuilder options={loaded.options} initialIds={initialIds} />;
}

export default function StackPage({ searchParams }: PageProps<"/stack">) {
  return (
    <PageShell width="wide">
      <p className="rounded-lg border bg-card px-4 py-2 text-sm text-muted-foreground">Sample data, not real opportunities.</p>
      <header className="flex flex-col gap-2">
        <h1 className="font-heading text-3xl font-semibold text-primary">Build my stack</h1>
        <p className="text-lg">Pick two programs, see your money month by month.</p>
      </header>
      <Suspense fallback={<p className="text-muted-foreground">Loading programs…</p>}>
        <StackLoader searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}
