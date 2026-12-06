import { AboutView } from "@/components/AboutView";
import { PageShell } from "@/components/PageShell";

export const metadata = { title: "About | Reroute" };

export default function AboutPage() {
  return (
    <PageShell width="reading">
      <AboutView />
    </PageShell>
  );
}
