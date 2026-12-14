import { Suspense } from "react";
import { AriCopilot } from "@/components/AriCopilot";
import { copilotDisabled } from "@/lib/copilot/flags";
import { voiceDisabled } from "@/lib/voice/flags";

// The layout's one line. ARI_COPILOT_DISABLED=1 renders nothing at all (a change takes effect on the next deploy).
export function AriCopilotMount() {
  if (copilotDisabled()) return null;
  // usePathname needs Suspense on dynamic routes; nothing shows until it resolves.
  return (
    <Suspense fallback={null}>
      <AriCopilot voiceEnabled={!voiceDisabled()} />
    </Suspense>
  );
}
