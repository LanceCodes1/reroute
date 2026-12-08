import { CreatorView } from "@/components/CreatorView";
import { PageShell } from "@/components/PageShell";

export const metadata = { title: "Meet the creator | Reroute" };

export default function CreatorPage() {
  return (
    <PageShell width="reading">
      <CreatorView />
    </PageShell>
  );
}
