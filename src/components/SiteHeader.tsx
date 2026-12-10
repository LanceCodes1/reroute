import Link from "next/link";
import { AuthLink } from "@/components/AuthLink";
import { HomeLogo } from "@/components/HomeLogo";
import { EXAMPLE_COMPARE_HREF, ROUTES_HREF } from "@/lib/siteLinks";
import { currentStoryVideo } from "@/lib/storyVideo";

const LINK =
  "rounded-sm px-1 py-3 text-sm text-foreground underline-offset-4 outline-none hover:underline";

// Static server component, dark like the landing page it sits on. On phones Compare example is hidden (the page's
// secondary button is that same link), so the bar stays one line at 390 px; Routes stays, because the landing page has no phone nav.
export function SiteHeader() {
  const story = currentStoryVideo();
  return (
    // U41: pinned and solid at all times (sticky, opaque, above the page). The landing's scroll-padding keeps focused
    // links and #anchors out from under it.
    <header className="dark sticky top-0 z-50 flex min-h-16 items-center border-b bg-background text-foreground">
      <nav
        aria-label="Main"
        className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-4 px-4 py-1"
      >
        <HomeLogo className="mr-auto" />
        <Link href="/programs" className={LINK}>
          Programs
        </Link>
        <Link href={EXAMPLE_COMPARE_HREF} className={`${LINK} hidden sm:inline`}>
          Compare example
        </Link>
        <Link href={ROUTES_HREF} className={LINK}>
          Routes
        </Link>
        {story && (
          <Link href={story.href} className={`${LINK} hidden sm:inline`}>
            <span aria-hidden="true">▶</span> Story
          </Link>
        )}
        <AuthLink className={`${LINK} cursor-pointer`} />
      </nav>
    </header>
  );
}
