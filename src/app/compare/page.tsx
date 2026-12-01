import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { comparePrograms, type Comparison } from "@/lib/comparePrograms";
import { matchSelection } from "@/lib/matchSelection";
import { parseCompareIds } from "@/lib/parseCompareIds";
import { CompareEmpty, CompareUnavailable, CompareView } from "@/components/CompareView";

// Request-time: searchParams and the database are read per visit, inside Suspense (cacheComponents is on).
async function CompareLoader({ searchParams }: Pick<PageProps<"/compare">, "searchParams">) {
  await connection();
  const { ids: raw } = await searchParams;
  const { ids, extraCount } = parseCompareIds(raw);

  // Active programs only; a retired or unknown id counts as missing.
  const rows = await prisma.program.findMany({
    where: { id: { in: ids }, status: "active" },
    include: { reports: true },
  });
  const { ordered, missingCount } = matchSelection(ids, rows);

  if (ordered.length < 2) return <CompareEmpty missingCount={missingCount} extraCount={extraCount} />;

  // Only comparePrograms is guarded: a bad report row shows "Comparison unavailable", never a partial table.
  let comparison: Comparison;
  try {
    comparison = comparePrograms(ordered, new Date());
  } catch {
    return <CompareUnavailable />;
  }

  return <CompareView comparison={comparison} missingCount={missingCount} extraCount={extraCount} />;
}

export default function ComparePage({ searchParams }: PageProps<"/compare">) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 bg-background px-4 py-8">
      <p className="rounded-lg border bg-card px-4 py-2 text-sm text-muted-foreground">
        Sample data, not real opportunities.
      </p>
      <h1 className="font-heading text-3xl font-semibold text-primary">Compare programs</h1>
      <Suspense fallback={<p className="text-muted-foreground">Loading comparison…</p>}>
        <CompareLoader searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
