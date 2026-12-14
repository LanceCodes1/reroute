import Link from "next/link";
import { RoadLine } from "@/components/RoadLine";
import { Card } from "@/components/ui/card";
import { EXAMPLE_COMPARE_HREF } from "@/lib/siteLinks";
import { STORY_HEADING, currentStoryVideo } from "@/lib/storyVideo";
import { PAGE_HEADING } from "@/lib/pageHeading";

// The page's words are Lance's, kept exactly as he wrote them (one change he approved: "the numbers on the page").
export const ABOUT_SECTIONS = ["why", "who", "how", "isnt", "ari"] as const;

const H2 = "font-heading text-[22px] leading-7 font-bold text-primary md:text-[26px] md:leading-8";
const BODY = "text-foreground/85";

const STEPS = [
  { title: "Browse", body: "See paid programs in LA County: what they pay, how long they run, and what they lead to." },
  { title: "Compare", body: "Put two or three side by side and see where people who went before you actually landed." },
  { title: "Map it out", body: "Lay out your road month by month, and ask Ari what the numbers mean." },
];

export function AboutView() {
  const story = currentStoryVideo();
  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-3">
        <h1 className={PAGE_HEADING}>Why Reroute</h1>
        <p className="text-lg">Time is currency. See where the road goes before you spend yours.</p>
      </header>

      <section data-section="why" className="flex flex-col gap-2">
        <p className={BODY}>
          Time keeps moving, and none of us gets it back. However it was spent inside, it doesn&apos;t have to decide the
          road we take outside. So when we come home, every step and every route matters. Most of us need money right
          out the gate, and it&apos;s easy to bounce from one stipend program to the next without knowing which ones
          actually lead somewhere. Reroute was built to show you where each road goes, from the people who walked it
          before you to the people who&apos;ll walk it after you, so you can pick the one that&apos;s worth your time.
        </p>
        {/* a-video-embed: the player lives below the landing hero; About links to it (only when a video ID is set). */}
        {story && (
          <p>
            <Link href={story.href} className="inline-flex min-h-11 items-center gap-2 font-semibold text-primary underline underline-offset-4">
              <span aria-hidden="true">▶</span> {STORY_HEADING}
            </Link>
          </p>
        )}
      </section>

      <section data-section="who" aria-labelledby="about-who" className="flex flex-col gap-2">
        <h2 id="about-who" className={H2}>Who it&apos;s for</h2>
        <p className={BODY}>
          Reroute is for anyone coming home, from the first week out through the first year. In the early weeks, when
          you&apos;re sorting out parole, housing, an ID and a phone all at once and program deadlines won&apos;t wait,
          it helps you choose fast and choose well. A few months in, when you&apos;re ready to get serious about what&apos;s
          next, it helps you pick the program that builds on the last one. It&apos;s also for the navigators and case
          managers helping people make those calls.
        </p>
      </section>

      <section data-section="how" aria-labelledby="about-how" className="flex flex-col gap-4">
        <h2 id="about-how" className={H2}>How it works</h2>
        <div className="relative">
          <RoadLine />
          <ol className="relative flex flex-col gap-6 md:grid md:grid-cols-3 md:gap-6">
            {STEPS.map((step, i) => (
              <li key={step.title} className="flex flex-col items-center gap-3 md:items-stretch">
                <span
                  data-road-step={i + 1}
                  aria-hidden
                  className="z-10 flex size-10 items-center justify-center self-center rounded-full bg-action font-heading text-base font-semibold text-action-foreground shadow-[var(--shadow-button)]"
                >
                  {i + 1}
                </span>
                <Card className="flex w-full flex-1 flex-col gap-2">
                  <h3 className="font-heading text-lg leading-6 font-semibold">{step.title}</h3>
                  <p className={BODY}>{step.body}</p>
                </Card>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section data-section="isnt" aria-labelledby="about-isnt" className="flex flex-col gap-2">
        <h2 id="about-isnt" className={H2}>What it isn&apos;t</h2>
        <p className={BODY}>
          Reroute shows where roads have led, not where yours will. It doesn&apos;t replace your navigator, case manager,
          or parole officer. No program pays to be listed. The programs and stories here are sample data for now.
        </p>
      </section>

      <section data-section="ari" aria-labelledby="about-ari" className="flex flex-col gap-3">
        <h2 id="about-ari" className={H2}>Ari</h2>
        <p className={BODY}>
          Ari is your guide. Ask anything about the programs you&apos;re comparing, and Ari helps you weigh them using the
          numbers on the page, or tells you when it doesn&apos;t know.
        </p>
        <Link
          href={EXAMPLE_COMPARE_HREF}
          className="flex min-h-12 w-fit items-center rounded-sm text-lg font-medium text-primary underline underline-offset-4 hover:text-primary/80"
        >
          Stuck between programs? Get with Ari and reroute.
        </Link>
      </section>

      {/* U19: a quiet link to the creator page, set apart from the page's own closing link. L2 adds What's next beside it. */}
      <p className="flex flex-wrap gap-x-6 border-t pt-6">
        <Link
          href="/about/creator"
          className="inline-flex min-h-11 items-center text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          Meet the creator →
        </Link>
        <Link
          href="/whats-next"
          className="inline-flex min-h-11 items-center text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          What&apos;s next →
        </Link>
      </p>
    </div>
  );
}
