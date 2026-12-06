import { PageShell } from "@/components/PageShell";
import { PrimaryLink, StateMessage } from "@/components/StateMessage";

// Shown for an unknown or retired program id. The heading text is relied on by the N6 spec.
export default function ProgramNotFound() {
  return (
    <PageShell width="reading">
      <StateMessage title="Program not found" actions={<PrimaryLink href="/programs">See all programs</PrimaryLink>}>
        <p>It may have been retired, or the link may be old.</p>
      </StateMessage>
    </PageShell>
  );
}
