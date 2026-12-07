import type { AriAccess } from "@/lib/ari/canAskAri";
import type { AriResult } from "@/lib/ari/askAri";

// A short plain-words note under Ari's heading when the answer isn't the usual live one. (The headings themselves stay as
// they are: the smoke specs look for them.) Nothing to say for a normal answer or the signed-out summary.
export function AriStatusNote({ source, access, dailyLimit }: { source: AriResult["source"]; access: AriAccess; dailyLimit: number }) {
  if (access === "over_limit") {
    return (
      <p className="text-sm text-muted-foreground">
        You&apos;ve used today&apos;s {dailyLimit} Ari answers. Back tomorrow. The summary below uses the same numbers.
      </p>
    );
  }
  if (source === "backup") {
    return (
      <p className="text-sm text-muted-foreground">
        Ari couldn&apos;t answer just now, so this is a plain summary built from the same numbers. You can ask again.
      </p>
    );
  }
  return null;
}
