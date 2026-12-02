import Link from "next/link";
import { AuthLink } from "@/components/AuthLink";
import { EXAMPLE_COMPARE_HREF, ROUTES_HREF } from "@/lib/siteLinks";

const LINK =
  "rounded-sm px-1 py-2 text-sm text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50";

// Static server component; wraps on phones instead of hiding links behind a menu.
export function SiteHeader() {
  return (
    <header className="border-b bg-background">
      <nav
        aria-label="Main"
        className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2"
      >
        <Link href="/" className="mr-auto font-heading text-xl font-semibold text-primary">
          Reroute
        </Link>
        <Link href="/programs" className={LINK}>
          Programs
        </Link>
        <Link href={EXAMPLE_COMPARE_HREF} className={LINK}>
          Compare example
        </Link>
        <Link href={ROUTES_HREF} className={LINK}>
          Routes
        </Link>
        <AuthLink className={`${LINK} cursor-pointer`} />
      </nav>
    </header>
  );
}
