"use client";

import { Button } from "@/components/ui/button";

// "Try again": an error page passes its reset; a page that rendered its own message just reloads.
export function TryAgainButton({ onClick }: { onClick?: () => void }) {
  return (
    <Button type="button" size="action-lg" className="w-full sm:w-auto" onClick={onClick ?? (() => window.location.reload())}>
      Try again
    </Button>
  );
}
