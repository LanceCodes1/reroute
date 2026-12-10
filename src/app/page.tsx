import Link from "next/link";
import { Briefcase, ChevronDown, Scale, Sparkles, UserRound } from "lucide-react";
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
import { currentStoryVideo } from "@/lib/storyVideo";


const IS = [
  "A way to compare paid programs by where people actually ended up.",
  "Pay shown first, in the unit the program uses.",
  "All sample data. None of these are real opportunities.",
];

const NOT_STRIP = [
  { text: "Not a job board", Icon: Briefcase },
  { text: "Doesn't rank or pick for you", Icon: Scale },
  { text: "Not a case manager", Icon: UserRound },
];

const ISNT = [
  "Not a job board. You can't apply here.",
  "Not a ranking. No scores, no \"best program.\"",
  "Ari explains the numbers but doesn't pick for you.",
];

// One main (amber) button per section; it already lifts and presses, .glow adds the soft glow. Secondary actions lift.
const MAIN = `${buttonVariants({ size: "action-lg" })} glow w-full sm:w-auto`;
const SECOND = `${buttonVariants({ variant: "outline", size: "action" })} lift w-full sm:w-auto`;
const H2 = "font-heading text-[28px] leading-[1.15] font-extrabold tracking-tight text-balance sm:text-[44px]";
const LEAD = "max-w-prose text-lg text-pretty text-foreground/85";
// U41 rework: every section but the hero is as tall as its content, 48 px above and below it (96 px between sections).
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
              Compare learn-and-earn programs by what they pay and where people who went before you ended up.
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

        <section data-scene="flyers" id="flyers" aria-labelledby="story-flyers" className={SECTION}>
          <div
            data-glow="coral"
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 -left-56 -z-10 size-[600px] max-w-none -translate-y-1/2"
            style={{ backgroundImage: glowGradient(GLOWS[1].color, GLOWS[1].alpha) }}
          />
          <div data-scene-content className="mx-auto flex w-full max-w-4xl flex-col gap-5">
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
        </section>

        <section data-scene="how" id="how-it-works" aria-labelledby="story-how" className={SECTION}>
          <div data-scene-content className="mx-auto flex w-full max-w-4xl flex-col gap-5">
            <h2 id="story-how" className={H2}>
              How it works
            </h2>
            {/* U41: the road. Four stops on one amber line that draws as you scroll; every stop is a link. */}
            <Road />
            <p className="text-lg font-medium text-foreground">No rankings. No pressure. You decide.</p>
            {/* Round 3: what Reroute isn't, always visible (the folded panel below says more). One row from sm up, stacked on phones. */}
            <ul aria-label="What Reroute isn't" className="flex flex-col gap-2 text-foreground/85 sm:flex-row sm:flex-wrap sm:gap-x-6">
              {NOT_STRIP.map(({ text, Icon }) => (
                <li key={text} className="flex items-center gap-2">
                  <Icon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
                  {text}
                </li>
              ))}
            </ul>
            <details className="group rounded-[20px] border bg-card text-card-foreground">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-[20px] px-5 py-3 font-heading text-lg font-semibold [&::-webkit-details-marker]:hidden">
                What Reroute is, and isn&apos;t
                <ChevronDown aria-hidden className="size-5 shrink-0 transition-transform duration-150 group-open:rotate-180" />
              </summary>
              <div className="grid gap-4 px-5 pb-5 sm:grid-cols-2">
                {[
                  { title: "Reroute is", items: IS },
                  { title: "Reroute isn't", items: ISNT },
                ].map(({ title, items }) => (
                  <div key={title}>
                    <h3 className="mb-2 font-heading text-base font-semibold text-primary">{title}</h3>
                    <ul className="flex list-disc flex-col gap-1.5 pl-5 text-foreground/85">
                      {items.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </details>
            <div>
              <Link href={ABOUT_HREF} className={MAIN}>
                Why we built Reroute
              </Link>
            </div>
          </div>
        </section>

        <section data-scene="ari" id="meet-ari" aria-labelledby="story-ari" className={SECTION}>
          <div data-scene-content className="mx-auto w-full max-w-4xl">
            {/* Meet Ari stands out: its own glowing card. No AI answer is shown (none is invented). */}
            <Reveal>
              <div className="ari-card flex flex-col gap-5 rounded-[24px] border-2 p-5 sm:p-8">
                <p className="flex items-center gap-2 text-sm font-semibold text-teal-text">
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
        </section>

        {story && (
          <section data-scene="story" id="story-card" aria-labelledby="story-video-title" className={SECTION}>
            <div data-scene-content className="mx-auto w-full max-w-4xl">
              <Reveal>
                <div className="flex flex-col gap-4 rounded-[24px] border bg-card p-5 text-card-foreground sm:p-8">
                  <h2 id="story-video-title" className={H2}>
                    {story.title}
                  </h2>
                  <p className={LEAD}>A short story about why Reroute exists.</p>
                  <div>
                    <Link href={story.href} className={SECOND}>
                      <span aria-hidden="true">▶</span> Watch the story
                    </Link>
                  </div>
                </div>
              </Reveal>
            </div>
          </section>
        )}

        <section data-scene="start" aria-labelledby="story-start" className={SECTION}>
          <div data-scene-content className="mx-auto w-full max-w-3xl">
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
