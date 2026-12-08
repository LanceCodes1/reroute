import { PageShell } from "@/components/PageShell";
import { WhatsNextView } from "@/components/WhatsNextView";

export const metadata = { title: "What's next | Reroute" };

export default function WhatsNextPage() {
  return (
    <PageShell width="reading">
      <WhatsNextView />
    </PageShell>
  );
}
