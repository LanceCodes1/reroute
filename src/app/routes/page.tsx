import { RoutesView } from "@/components/RoutesView";
import { SAMPLE_ROUTES } from "@/lib/routes/sampleRoutes";

export const metadata = { title: "Routes | Reroute" };

export default function RoutesPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 bg-background px-4 py-8">
      <p className="rounded-lg border bg-card px-4 py-2 text-sm text-muted-foreground">
        Sample data — fictional routes.
      </p>
      <h1 className="font-heading text-3xl font-semibold text-primary">Routes</h1>
      <p className="text-lg">Same starting point, three different roads.</p>
      <RoutesView routes={SAMPLE_ROUTES} />
    </main>
  );
}
