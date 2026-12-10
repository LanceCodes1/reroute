import Link from "next/link";
import { House } from "lucide-react";
import { Lockup } from "@/components/Lockup";

// U37: on every page the Reroute logo goes home (the landing page). Phones also show a small house icon beside it.
// Brand kit v1: the picture is the Lockup (R mark + "eroute"). Both headers are midnight in both themes (U50), so it is
// always the on-dark version. The accessible name stays "Reroute home" (the lockup is aria-hidden). 44 px tall tap area.
export function HomeLogo({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`brand-lockup-link inline-flex min-h-11 items-center gap-2 rounded-sm ${className}`}>
      <House aria-hidden className="size-5 shrink-0 text-primary md:hidden" />
      <Lockup tone="dark" />
      <span className="sr-only">Reroute home</span>
    </Link>
  );
}
