import { FlyerDropPreview } from "@/components/FlyerDropPreview";
import { PageShell } from "@/components/PageShell";
import { SAMPLE_DRAFT, SAMPLE_FLYER, draftRows } from "@/lib/previews";

export const metadata = { title: "Flyer Drop preview | Reroute" };

// U45: a static preview. No database, sign-in or AI.
export default function FlyerDropPage() {
  return (
    <PageShell width="wide">
      <FlyerDropPreview flyer={SAMPLE_FLYER} rows={draftRows(SAMPLE_DRAFT)} />
    </PageShell>
  );
}
