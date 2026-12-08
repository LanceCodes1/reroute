import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { PayLine } from "@/components/PayLine";
import { HeroBackdrop } from "@/components/story/HeroBackdrop";
import { RouteLine } from "@/components/story/RouteLine";
import { StoryScene } from "@/components/story/StoryScene";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SEED_PROGRAMS, SEED_REPORTS } from "@/data/seedData";
import { PREVIEW_AS_OF, landingPreview } from "@/lib/landingPreview";
import { ABOUT_HREF, EXAMPLE_COMPARE_HREF, ROUTES_HREF } from "@/lib/siteLinks";
import { GLOWS, glowGradient } from "@/lib/story/landingTheme";
import type { ProgramCardOutcome } from "@/lib/toProgramCard";

const IS = [
  "A way to compare paid programs by where people actually ended up.",
  "Pay shown first, in the unit the program uses.",
  "All sample data. None of these are real opportunities.",
];

const ISNT = [
  "Not a job board. You can't apply here.",
  "Not a ranking. No scores, no \"best program.\"",
  "Ari explains the numbers but doesn't pick for you.",
];

const STEPS = ["Know what it pays.", "See where it leads.", "Make your own choice."];

// One main (amber) button per scene; it already lifts and presses, .glow adds the soft glow. Secondary actions lift.
const MAIN = `${buttonVariants({ size: "action-lg" })} glow w-full sm:w-auto`;
const SECOND = `${buttonVariants({ variant: "outline", size: "action" })} lift w-full sm:w-auto`;
const H2 = "font-heading text-[28px] leading-[1.15] font-extrabold tracking-tight text-balance sm:text-[44px]";
const LEAD = "max-w-prose text-lg text-pretty text-foreground/85";
// The words sit on a near-solid scrim (.story-copy), so the route line and glows never lower their contrast.
const COPY = "story-copy flex max-w-3xl flex-col gap-5 rounded-[24px] p-1 sm:p-6";

// Footer links: same text and look, with a 44 px tall tap area (DESIGN-SYSTEM 3).
const FOOTER_LINK = "inline-flex min-h-11 items-center align-middle underline underline-offset-4 hover:text-foreground";

// Right under the pay, same words as the program cards: counts, never percentages, never green or red.
function Outcome({ outcome }: { outcome: ProgramCardOutcome }) {
  if (outcome.kind === "shown") {
    return (
      <p className="font-medium text-foreground">
        {outcome.jobCount} of {outcome.knownCount} got a job within 90 days of leaving
      </p>
    );
  }
  return <p className="font-medium text-foreground">{outcome.kind === "hidden" ? "Not enough reports yet" : "Outcome data unavailable"}</p>;
}

// U37 cinematic landing: five full-screen scenes that fade and slide like slides, a route line drawn as you scroll, and a
// gentle scroll snap (CSS). Static: every word is in the first HTML. The .dark wrapper scopes the midnight tokens to this page.
export default function LandingPage() {
  const preview = landingPreview(SEED_PROGRAMS, SEED_REPORTS, PREVIEW_AS_OF);
  return (
    <div className="dark landing-story relative flex flex-1 flex-col overflow-x-clip bg-background text-foreground">
      {/* Small static glows (no loops): violet near the top; the coral one sits behind the comparison (its scene backdrop). */}
      <div
        data-glow="violet"
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 -right-48 size-[640px] max-w-none"
        style={{ backgroundImage: glowGradient(GLOWS[0].color, GLOWS[0].alpha) }}
      />

      <main className="relative isolate flex flex-1 flex-col">
        <RouteLine />

        <StoryScene
          name="hero"
          labelledBy="story-hero"
          fill="below-header"
          contentClassName="max-w-3xl"
          backdrop={<HeroBackdrop />}
        >
          <div className={COPY}>
            <p className="w-fit rounded-full border px-3 py-1 text-sm text-muted-foreground">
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
        </StoryScene>

        <StoryScene name="problem" labelledBy="story-problem" contentClassName="max-w-3xl">
          <div className={COPY}>
            <h2 id="story-problem" className={H2}>
              Time is currency.
            </h2>
            <p className={LEAD}>
              Most of us need money right out the gate, and it&apos;s easy to bounce from one stipend program to the next
              without knowing which ones actually lead somewhere.
            </p>
            <p className="font-heading text-xl font-bold text-primary sm:text-2xl">See where the road goes before you spend yours.</p>
            <div>
              <Link href={ROUTES_HREF} className={MAIN}>
                See sample routes
              </Link>
            </div>
          </div>
        </StoryScene>

        <StoryScene name="how" labelledBy="story-how" contentClassName="max-w-4xl">
          <div className={`${COPY} max-w-4xl`}>
            <h2 id="story-how" className={H2}>
              How it works
            </h2>
            {/* Not clickable, so the steps never lift. */}
            <ol className="grid gap-3 sm:grid-cols-3">
              {STEPS.map((step, i) => (
                <Card as="li" key={step} className="flex flex-col gap-3 md:p-5">
                  <span
                    aria-hidden
                    className="flex size-10 items-center justify-center rounded-full bg-action font-heading text-base font-semibold text-action-foreground"
                  >
                    {i + 1}
                  </span>
                  <span className="font-heading text-lg leading-6 font-semibold">{step}</span>
                </Card>
              ))}
            </ol>
            <p className="text-lg font-medium text-foreground">No rankings. No pressure. You decide.</p>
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
        </StoryScene>

        <StoryScene
          name="preview"
          labelledBy="story-preview"
          contentClassName="max-w-5xl"
          backdrop={
            <div
              data-glow="coral"
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 -left-56 -z-10 size-[600px] max-w-none -translate-y-1/2"
              style={{ backgroundImage: glowGradient(GLOWS[1].color, GLOWS[1].alpha) }}
            />
          }
        >
          <div className={`${COPY} max-w-5xl gap-4`}>
            <p className="w-fit rounded-full border px-3 py-1 text-sm text-muted-foreground">
              Sample data, not real opportunities.
            </p>
            <h2 id="story-preview" className={H2}>
              Three programs, side by side.
            </h2>
            <p className={LEAD}>Pay first, then where people who went before you actually landed.</p>
            <ul className="grid gap-3 md:grid-cols-3">
              {preview.map((card) => (
                <li key={card.id}>
                  <Link
                    href={`/programs/${card.id}`}
                    className="lift flex h-full flex-col gap-1 rounded-[20px] border bg-card p-4 text-card-foreground shadow-[var(--shadow-card)] md:p-5"
                  >
                    <h3 className="font-heading text-lg leading-6 font-semibold text-primary">{card.name}</h3>
                    <p className="text-sm text-muted-foreground">{card.orgName}</p>
                    <PayLine text={card.payText} className="mt-1" />
                    <Outcome outcome={card.outcome} />
                  </Link>
                </li>
              ))}
            </ul>
            <div>
              <Link href={EXAMPLE_COMPARE_HREF} className={MAIN}>
                Open this comparison
              </Link>
            </div>
          </div>
        </StoryScene>

        <StoryScene name="start" labelledBy="story-start" contentClassName="max-w-3xl">
          <div className={`${COPY} items-start`}>
            <h2 id="story-start" className={H2}>
              Pick the road that&apos;s worth your time.
            </h2>
            <p className={LEAD}>Browse paid programs, put two or three side by side, and make your own choice.</p>
            <Link href="/programs" className={MAIN}>
              Find a paid program
            </Link>
          </div>
        </StoryScene>
      </main>

      <footer className="relative border-t bg-background px-4 py-6 text-center text-sm text-muted-foreground">
        Built by Lance Gonzalez · Next Chapter Fall &apos;26 ·{" "}
        <Link href={ABOUT_HREF} className={FOOTER_LINK}>
          About Reroute
        </Link>{" "}
        ·{" "}
        <Link href="/whats-next" className={FOOTER_LINK}>
          What&apos;s next
        </Link>{" "}
        ·{" "}
        <Link href="/navigator" className={FOOTER_LINK}>
          Admin · Navigator sign-in
        </Link>
      </footer>
    </div>
  );
}
