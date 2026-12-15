import { ComingSoonPreview } from "@/components/ComingSoonPreview";
import { PageShell } from "@/components/PageShell";
import { REROUTE_INSIDE_LINE } from "@/lib/previews";

export const metadata = { title: "Reroute Inside preview | Reroute" };

// a-coming-soon: a static preview. No database, sign-in or AI.
export default function RerouteInsidePage() {
  return (
    <PageShell width="reading">
      <ComingSoonPreview title="Reroute Inside" line={REROUTE_INSIDE_LINE} />
    </PageShell>
  );
}
