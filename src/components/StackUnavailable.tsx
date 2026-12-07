import { StateMessage } from "@/components/StateMessage";
import { TryAgainButton } from "@/components/TryAgainButton";

// Build my stack can't load its programs.
export function StackUnavailable() {
  return (
    <StateMessage title="We couldn't load the programs." headingLevel={2} alert actions={<TryAgainButton />}>
      <p>That&apos;s on our side. Try again in a moment.</p>
    </StateMessage>
  );
}
