import { ComingSoonPreview } from "@/components/ComingSoonPreview";
import { PageShell } from "@/components/PageShell";
import { ROUTE_SHARING_LINE } from "@/lib/previews";

export const metadata = { title: "Route sharing preview | Reroute" };

// a-coming-soon: a static preview. No database, sign-in or AI.
export default function RouteSharingPage() {
  return (
    <PageShell width="reading">
      <ComingSoonPreview title="Route sharing" line={ROUTE_SHARING_LINE} />
    </PageShell>
  );
}
