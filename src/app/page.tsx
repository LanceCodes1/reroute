import Link from "next/link";
import { Briefcase, Scale, Sparkles, UserRound } from "lucide-react";
import { Flyers } from "@/components/story/Flyers";
import { HeroArt } from "@/components/story/HeroArt";
import { HeroBackdrop } from "@/components/story/HeroBackdrop";
import { Reveal } from "@/components/story/Reveal";
import { Road } from "@/components/story/Road";
import { buttonVariants } from "@/components/ui/button";
import { SEED_PROGRAMS, SEED_REPORTS } from "@/data/seedData";
import { TAP_QUESTIONS } from "@/lib/ari/tapAnswers";
import { PREVIEW_AS_OF, landingPreview } from "@/lib/landingPreview";
import { ABOUT_HREF, EXAMPLE_COMPARE_HREF } from "@/lib/siteLinks";
import { FLYER_COMPARE_HREF, flyerCards } from "@/lib/story/flyers";
import { GLOWS, glowGradient } from "@/lib/story/landingTheme";
import { ASK_ARI_HREF } from "@/lib/story/roadGeometry";
import { StoryHashScroll } from "@/components/StoryHashScroll";
import { StoryPlayer } from "@/components/StoryPlayer";
import { STORY_HEADING, currentStoryVideo } from "@/lib/storyVideo";

const NOT_STRIP = [
  { title: "Not a job board", line: "You can't apply here. It shows where programs led.", Icon: Briefcase },
  { title: "Doesn't rank or pick for you", line: "No scores, no 'best program.' You decide.", Icon: Scale },
  { title: "Not a case manager", line: "Use it with your navigator, not instead.", Icon: UserRound },
];

// One main (amber) button per section; it already lifts and presses, .glow adds the soft glow. Secondary actions lift.
const MAIN = `${buttonVariants({ size: "action-lg" })} glow w-full sm:w-auto`;
const SECOND = `${buttonVariants({ variant: "outline", size: "action" })} lift w-full sm:w-auto`;
const H2 = "font-heading text-[28px] leading-[1.15] font-extrabold tracking-tight text-balance sm:text-[44px]";
const LEAD = "max-w-prose text-lg text-pretty text-foreground/85";
// U41 rework: every section but the hero is as tall as its content, 48 px above and below it (96 px between sections).
// a-radar-polish (Dec 14): every section's content sits in the hero's max-w-6xl wrapper, so all left edges line up; inside
// it, each section keeps its old reading width (max-w-4xl, or 3xl for the last call), left-aligned.
const SECTION = "relative px-4 py-12 sm:px-6";

// Footer links: same text and look, with a 44 px tall tap area (DESIGN-SYSTEM 3).
const FOOTER_LINK = "inline-flex min-h-11 items-center align-middle underline underline-offset-4 hover:text-foreground";

// Meet Ari's sample situation: one answer to each of Ari's own tap questions (fictional, labelled as a sample).
const SAMPLE_SITUATION: Record<string, string> = { money: "this_month", zeroPay: "short", hours: "under_20" };

// The hero plus the 4rem top bar fill about 85% of the screen, so the flyers peek in, even on small phones.
// U41 landing: hero → two flyers → the road → Meet Ari → final call to action. No blank gaps: only the hero is near
// full-screen (85%, so the flyers peek in); sections never fade out. Things slide in and settle with a small spring as they
// enter, after hydration only (Reveal, Flyers). Static: every word is in the first HTML. The .dark wrapper scopes the
// midnight tokens to this page.
export default function LandingPage() {
  const story = currentStoryVideo();
  const flyers = flyerCards(landingPreview(SEED_PROGRAMS, SEED_REPORTS, PREVIEW_AS_OF));
  return (
    <div className="dark landing-story relative flex flex-1 flex-col overflow-x-clip bg-background text-foreground">
      {/* Small static glows (no loops): violet near the top, coral behind the flyers. */}
      <div
        data-glow="violet"
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 -right-48 size-[640px] max-w-none"
        style={{ backgroundImage: glowGradient(GLOWS[0].color, GLOWS[0].alpha) }}
      />

      <main className="relative isolate flex flex-1 flex-col">
        <section data-scene="hero" aria-labelledby="story-hero" className="relative isolate flex min-h-[calc(85svh-4rem)] flex-col justify-start px-4 py-12 sm:px-6 md:justify-center">
          <HeroBackdrop media={<HeroArt />} />
          {/* The hero art shows: no dark box here, only the soft fade (HeroBackdrop). On wide screens the words sit over
              the picture's calm, dark left side; on phones, over the calm sky at the top. AA is measured against the
              real picture (e2e/landing-hero-art.spec.ts). The label keeps a solid pill so its small text stays readable. */}
          <div data-scene-content className="mx-auto flex w-full max-w-6xl flex-col gap-5">
            <div className="flex max-w-xl flex-col gap-5 md:max-w-md lg:max-w-xl">
            <p className="w-fit rounded-full border bg-background px-3 py-1 text-sm text-muted-foreground">
              Sample data, not real opportunities.
            </p>
            <h1 id="story-hero" className="text-[36px] leading-[1.15] font-extrabold tracking-tight text-balance sm:text-[60px]">
              See where paid programs actually lead.
            </h1>
            <p className={LEAD}>
              Paid programs for people coming home. See what each one pays and where people who went before you ended up.
            </p>
            {/* ONE main action and ONE secondary action. */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
              <Link href="/programs" className={MAIN}>
                Explore programs
              </Link>
              <Link href={EXAMPLE_COMPARE_HREF} className={SECOND}>
                See an example comparison
              </Link>
            </div>
            </div>
          </div>
        </section>

        {/* a-video-embed (Lance, Dec 13): the 2-minute story right below the hero. Click-to-play; only when a video ID is set.
            a-video-polish (Dec 14): the hero's width (max-w-6xl), so the heading lines up with the hero title; the player stays
            at most 896 px, left-aligned. The -3rem scroll margin cancels the 48 px top padding, so /#story lands with the
            heading (not the section's edge) just under the bar; StoryHashScroll keeps it there through hydration. */}
        {story && (
          <section data-scene="story" id="story" aria-labelledby="story-video-title" className={SECTION} style={{ scrollMarginTop: "-3rem" }}>
            <StoryHashScroll id="story" />
            <div data-scene-content className="mx-auto flex w-full max-w-6xl flex-col gap-5">
              <h2 id="story-video-title" className={H2}>
                {STORY_HEADING}
              </h2>
              <p className={LEAD}>A short story about why Reroute exists.</p>
              <div className="w-full max-w-4xl">
                <StoryPlayer video={story} />
              </div>
            </div>
          </section>
        )}

        <section data-scene="flyers" id="flyers" aria-labelledby="story-flyers" className={SECTION}>
          <div
            data-glow="coral"
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 -left-56 -z-10 size-[600px] max-w-none -translate-y-1/2"
            style={{ backgroundImage: glowGradient(GLOWS[1].color, GLOWS[1].alpha) }}
          />
          <div data-scene-content className="mx-auto w-full max-w-6xl">
            <div className="flex w-full max-w-4xl flex-col gap-5">
            {/* Lance's "Time is currency" words, as the flyers' intro. */}
            <p className="font-heading text-xl font-bold text-primary sm:text-2xl">Time is currency.</p>
            <p className={LEAD}>
              Most of us need money right out the gate, and it&apos;s easy to bounce from one stipend program to the next
              without knowing which ones actually lead somewhere.
            </p>
            <p className="w-fit rounded-full border px-3 py-1 text-sm text-muted-foreground">Sample data, not real opportunities.</p>
            <h2 id="story-flyers" className={H2}>
              Which one would you take?
            </h2>
            <Flyers cards={flyers} />
            <p className="text-sm text-muted-foreground">
              Counts are people who got a job within 90 days of leaving, among those whose outcome is known.
            </p>
            <p className="font-heading text-xl font-bold text-primary sm:text-2xl">See where the road goes before you spend yours.</p>
            <div>
              <Link href={FLYER_COMPARE_HREF} className={MAIN}>
                Compare these two
              </Link>
            </div>
            </div>
          </div>
        </section>

        <section data-scene="how" id="how-it-works" aria-labelledby="story-how" className={SECTION}>
          <div data-scene-content className="mx-auto w-full max-w-6xl">
            <div className="flex w-full max-w-4xl flex-col gap-5">
            <h2 id="story-how" className={H2}>
              How it works
            </h2>
            {/* U41: the road. Four stops on one amber line that draws as you scroll; every stop is a link. */}
            <Road />
            <p className="text-lg font-medium text-foreground">No rankings. No pressure. You decide.</p>
            {/* Round 3: what Reroute isn't, three cards in the road-stop cards' style (always visible; replaces the old folded panel).
                Stacked on phones, three columns from md. Static: they are not links, so they never lift, glow or take focus.
                The icon sits in a soft neutral circle. */}
            <p aria-hidden className="text-sm font-semibold tracking-wide text-muted-foreground">
              What Reroute isn&apos;t
            </p>
            <ul aria-label="What Reroute isn't" className="grid gap-4 md:grid-cols-3">
              {NOT_STRIP.map(({ title, line, Icon }) => (
                <li
                  key={title}
                  className="flex flex-col gap-3 rounded-[20px] border bg-card p-4 text-card-foreground shadow-[var(--shadow-card)]"
                >
                  <span data-icon-circle aria-hidden className="flex size-11 items-center justify-center rounded-full bg-muted text-foreground">
                    <Icon className="size-5" />
                  </span>
                  <h3 className="font-heading text-lg leading-6 font-semibold">{title}</h3>
                  <p className="text-foreground/85">{line}</p>
                </li>
              ))}
            </ul>
            <div>
              <Link href={ABOUT_HREF} className={MAIN}>
                Why we built Reroute
              </Link>
            </div>
            </div>
          </div>
        </section>

        <section data-scene="ari" id="meet-ari" aria-labelledby="story-ari" className={SECTION}>
          <div data-scene-content className="mx-auto w-full max-w-6xl">
            <div className="w-full max-w-4xl">
            {/* Meet Ari stands out: its own glowing card. No AI answer is shown (none is invented). */}
            <Reveal>
              <div className="ari-card flex flex-col gap-5 rounded-[24px] border-2 p-5 sm:p-8">
                <p className="flex items-center gap-2 text-sm font-semibold text-ari-violet">
                  <Sparkles aria-hidden className="size-5" />
                  AI guide
                </p>
                <h2 id="story-ari" className={H2}>
                  Meet Ari, your AI guide.
                </h2>
                <p className={LEAD}>Ari explains the trade-offs between the programs you compare, in plain words, and leaves the choice to you.</p>
                <div className="grid gap-5 md:grid-cols-2">
                  <div className="flex flex-col gap-2 rounded-[20px] border bg-background/70 p-4">
                    <h3 className="font-heading text-lg font-bold">Sample situation</h3>
                    <dl className="flex flex-col gap-2">
                      {TAP_QUESTIONS.map((q) => (
                        <div key={q.key} className="flex flex-col">
                          <dt className="text-sm text-foreground/85">{q.question}</dt>
                          <dd className="font-semibold">{q.options.find((o) => o.value === SAMPLE_SITUATION[q.key])?.label}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                  <div className="flex flex-col gap-2 rounded-[20px] border bg-background/70 p-4">
                    <h3 className="font-heading text-lg font-bold">What Ari helps with</h3>
                    <ul className="flex list-disc flex-col gap-1.5 pl-5 text-foreground/85">
                      <li>Weighing money now against training that pays off later.</li>
                      <li>Reading each program&apos;s pay and where it led, side by side.</li>
                      <li>Saying when the quick-cash option fits your situation.</li>
                    </ul>
                  </div>
                </div>
                <div>
                  <Link href={ASK_ARI_HREF} className={MAIN}>
                    Ask Ari
                  </Link>
                </div>
              </div>
            </Reveal>
            </div>
          </div>
        </section>

        <section data-scene="start" aria-labelledby="story-start" className={SECTION}>
          <div data-scene-content className="mx-auto w-full max-w-6xl">
            <div className="w-full max-w-3xl">
            <Reveal className="flex flex-col items-start gap-5">
              <h2 id="story-start" className={H2}>
                Pick the road that&apos;s worth your time.
              </h2>
              <p className={LEAD}>Browse paid programs, put two or three side by side, and make your own choice.</p>
              <Link href="/programs" className={MAIN}>
                Find a paid program
              </Link>
            </Reveal>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative border-t bg-background px-4 py-6 text-center text-sm text-muted-foreground">
        Built by Lance Gonzalez · Next Chapter Fall &apos;26 ·{" "}
        <Link href={ABOUT_HREF} className={FOOTER_LINK}>
          About Reroute
        </Link>{" "}
        ·{" "}
        <Link href="/whats-next" className={FOOTER_LINK}>
          What&apos;s next
        </Link>
      </footer>
    </div>
  );
}
