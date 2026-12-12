import { Suspense } from "react";
import { AriOrb } from "@/components/AriOrb";
import { ariOrbDisabled } from "@/lib/ariOrb";

// The layout's one line. ARI_ORB_DISABLED=1 renders nothing at all (a change takes effect on the next deploy).
export function AriOrbMount() {
  if (ariOrbDisabled()) return null;
  // usePathname needs Suspense on dynamic routes; nothing shows until it resolves.
  return (
    <Suspense fallback={null}>
      <AriOrb />
    </Suspense>
  );
}
