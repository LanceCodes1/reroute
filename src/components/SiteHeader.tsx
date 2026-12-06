import Link from "next/link";
import { AuthLink } from "@/components/AuthLink";
import { EXAMPLE_COMPARE_HREF, ROUTES_HREF } from "@/lib/siteLinks";

const LINK =
  "rounded-sm px-1 py-3 text-sm text-foreground underline-offset-4 outline-none hover:underline";

// Static server component, dark like the landing page it sits on. On phones only Programs and Sign in show, so the bar
// stays one line at 390 px (Compare example and Routes are also the page's own actions and the phone nav).
export function SiteHeader() {
  return (
    <header className="dark border-b bg-background text-foreground">
      <nav
        aria-label="Main"
        className="mx-auto flex w-full max-w-6xl items-center gap-x-4 px-4 py-2"
      >
        <Link href="/" className="mr-auto font-heading text-xl font-semibold text-primary">
          Reroute
        </Link>
        <Link href="/programs" className={LINK}>
          Programs
        </Link>
        <Link href={EXAMPLE_COMPARE_HREF} className={`${LINK} hidden sm:inline`}>
          Compare example
        </Link>
        <Link href={ROUTES_HREF} className={`${LINK} hidden sm:inline`}>
          Routes
        </Link>
        <AuthLink className={`${LINK} cursor-pointer`} />
      </nav>
    </header>
  );
}
