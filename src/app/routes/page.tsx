import { PageShell } from "@/components/PageShell";
import { RoutesView } from "@/components/RoutesView";
import { SEED_PROGRAMS } from "@/data/seedData";
import { SAMPLE_ROUTES } from "@/lib/routes/sampleRoutes";

export const metadata = { title: "Routes | Reroute" };

// Program names come from the server so the seed data stays out of the browser bundle. Active programs only (U40):
// a name links to its page only when that page exists.
const PROGRAM_NAMES = Object.fromEntries(SEED_PROGRAMS.filter((p) => p.status === "active").map((p) => [p.id, p.name]));

export default function RoutesPage() {
  return (
    <PageShell width="wide">
      <p className="rounded-lg border bg-card px-4 py-2 text-sm text-muted-foreground">
        Sample data, not real opportunities. Fictional routes.
      </p>
      <header className="flex flex-col gap-2">
        <h1 className="font-heading text-[28px] leading-tight font-bold text-primary md:text-4xl">Routes</h1>
        <p className="text-lg">Three fictional first years home, month by month. See where each road led before you pick yours.</p>
      </header>
      <RoutesView routes={SAMPLE_ROUTES} programNames={PROGRAM_NAMES} />
      <p className="text-sm text-muted-foreground">Fictional routes built from sample data. Not a promise.</p>
    </PageShell>
  );
}
