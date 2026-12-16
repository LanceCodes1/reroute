import { ComingSoonPreview, RouteSharingSample } from "@/components/ComingSoonPreview";
import { PageShell } from "@/components/PageShell";
import { ROUTE_SHARING_LINE } from "@/lib/previews";

export const metadata = { title: "Route sharing preview | Reroute" };

// a-coming-soon: a static preview with a non-working sample (Dec 15). No database, sign-in or AI.
export default function RouteSharingPage() {
  return (
    <PageShell width="reading">
      <ComingSoonPreview title="Route sharing" line={ROUTE_SHARING_LINE}>
        <RouteSharingSample />
      </ComingSoonPreview>
    </PageShell>
  );
}
