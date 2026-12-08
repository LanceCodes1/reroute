import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { loadComparison } from "@/lib/loadComparison";
import { ROUTES_HREF } from "@/lib/siteLinks";
import { CompareEmpty, CompareUnavailable, CompareView } from "@/components/CompareView";

// Vercel time limit for this page and its Server Actions (Ask Ari: up to 20 s for the model, plus DB calls).
export const maxDuration = 30;

// Request-time: searchParams and the database are read per visit, inside Suspense (cacheComponents is on).
async function CompareLoader({ searchParams }: Pick<PageProps<"/compare">, "searchParams">) {
  await connection();
  const { ids: raw } = await searchParams;
  const loaded = await loadComparison(raw);

  if (loaded.kind === "empty") {
    return <CompareEmpty missingCount={loaded.missingCount} extraCount={loaded.extraCount} />;
  }
  if (loaded.kind === "unavailable") return <CompareUnavailable />;

  // Sign-in from Ask Ari comes back to this exact comparison URL.
  const idsParam = Array.isArray(raw) ? raw.join(",") : (raw ?? "");
  const returnTo = `/compare?${new URLSearchParams({ ids: idsParam })}`;

  return (
    <CompareView
      comparison={loaded.comparison}
      projection={loaded.projection}
      missingCount={loaded.missingCount}
      extraCount={loaded.extraCount}
      returnTo={returnTo}
    />
  );
}

export default function ComparePage({ searchParams }: PageProps<"/compare">) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 bg-background px-4 pt-6 pb-8">
      <p className="rounded-lg border bg-card px-4 py-2 text-sm text-muted-foreground">
        Sample data, not real opportunities.
      </p>
      <h1 className="font-heading text-3xl font-semibold text-primary">Compare programs</h1>
      <Suspense fallback={<p className="text-muted-foreground">Loading comparison…</p>}>
        <CompareLoader searchParams={searchParams} />
      </Suspense>
      <Link href={ROUTES_HREF} className="w-fit py-2 text-primary underline underline-offset-4">
        See three sample routes
      </Link>
    </main>
  );
}
