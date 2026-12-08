import Link from "next/link";
import { House } from "lucide-react";

// U37: on every page the Reroute logo goes home (the landing page). Phones also show a small house icon beside it.
// The link reads "Reroute home"; the visible word stays "Reroute". 44 px tall tap area.
export function HomeLogo({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/"
      className={`inline-flex min-h-11 items-center gap-1.5 rounded-sm font-heading text-xl font-semibold text-primary ${className}`}
    >
      <House aria-hidden className="size-5 shrink-0 md:hidden" />
      Reroute<span className="sr-only"> home</span>
    </Link>
  );
}
