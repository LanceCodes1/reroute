import { PageShell } from "@/components/PageShell";
import { PrimaryLink, SecondaryLink, StateMessage } from "@/components/StateMessage";

export const metadata = { title: "Page not found | Reroute" };

// Any address that doesn't exist. (A retired or unknown program id has its own page, with its own words.)
export default function NotFound() {
  return (
    <PageShell width="reading">
      <StateMessage
        title="We can't find that page."
        actions={
          <>
            <PrimaryLink href="/programs">Explore programs</PrimaryLink>
            <SecondaryLink href="/">Go to the home page</SecondaryLink>
          </>
        }
      >
        <p>The link may be old, or the page may have moved.</p>
      </StateMessage>
    </PageShell>
  );
}
