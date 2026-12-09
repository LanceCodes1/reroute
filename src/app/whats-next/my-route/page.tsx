import { MyRoutePreview } from "@/components/MyRoutePreview";
import { PageShell } from "@/components/PageShell";
import { SEED_PROGRAMS } from "@/data/seedData";
import { SAVED_ROUTES, savedRouteView } from "@/lib/previews";

export const metadata = { title: "My Route preview | Reroute" };

// U45: a static preview built from the sample programs on the server. No database, sign-in or AI.
export default function MyRoutePage() {
  return (
    <PageShell width="reading">
      <MyRoutePreview routes={SAVED_ROUTES.map((r) => savedRouteView(r, SEED_PROGRAMS))} />
    </PageShell>
  );
}
