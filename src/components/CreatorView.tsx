import Image from "next/image";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { CREATOR_LINKS, CREATOR_PHOTO, creatorButtons, type CreatorLinks } from "@/lib/creator";
import { cn } from "@/lib/utils";

// U19 "Meet the creator": Lance's copy, word for word. One calm, editorial column (the page uses the reading width).
const H2 = "font-heading text-[22px] leading-7 font-bold text-primary md:text-[26px] md:leading-8";
const BODY = "text-foreground/85";

const SINCE_COMING_HOME = [
  "Graduate, The Knowledge House (AI Business Solutions), with IBM Generative AI Engineering on Coursera",
  "California Justice Leaders Fellow (AmeriCorps), community navigator at Mass Liberation",
  "Case Manager, Reentry Services, Re-Evolution",
  "Technical Facilitator and Teaching Assistant, Firme Coding",
  "AI Builder, Next Chapter, where he built Reroute",
  "AI Tech Corps (TKH × OptimaNova AI)",
  "Defy Ventures entrepreneurship bootcamp",
  "Computer Science, Cal State LA",
  "Founder, The Reframe Network",
];

export function CreatorView({ links = CREATOR_LINKS, photo = CREATOR_PHOTO }: { links?: CreatorLinks; photo?: string }) {
  const buttons = creatorButtons(links);
  return (
    <div className="flex flex-col gap-8">
      <Link href="/about" className="tap-44 w-fit py-2 text-sm text-primary underline underline-offset-4">
        ← Back to About
      </Link>

      {/* Round 3 design fix: a centered header. 4:5 portrait (280 px wide, up to 280 on phones), then name, title and the
          Portfolio pill. The story below stays left-aligned. */}
      <header className="flex flex-col items-center gap-5 text-center">
        <h1 className="font-heading text-[28px] leading-9 font-extrabold text-primary md:text-[36px] md:leading-10">
          Meet the creator
        </h1>
        {photo ? (
          <div className="relative aspect-[4/5] w-full max-w-[280px] shrink-0 overflow-hidden rounded-[20px] border border-edge">
            <Image
              src={photo}
              alt="Lance Gonzalez, creator of Reroute."
              fill
              sizes="(min-width: 312px) 280px, calc(100vw - 32px)"
              className="object-cover object-[50%_0%]"
            />
          </div>
        ) : (
          // Neutral placeholder until a photo is set; the name is right beneath it, so the circle is decorative.
          <div
            aria-hidden="true"
            className="flex size-24 shrink-0 items-center justify-center rounded-full border border-edge bg-muted font-heading text-2xl font-bold text-foreground"
          >
            LG
          </div>
        )}
        <div className="flex flex-col gap-1">
          <p className="font-heading text-xl leading-tight font-bold text-foreground">Lance Gonzalez</p>
          <p className="text-muted-foreground">AI Practitioner &amp; Reentry Technologist</p>
        </div>
        {buttons.length > 0 && (
          <div className="flex flex-wrap justify-center gap-3">
            {buttons.map((b) => (
              <a
                key={b.key}
                href={b.href}
                target="_blank"
                rel="noopener noreferrer"
                // A pill in the heading's color (text and border) with a very light tint of it inside.
                className={cn(buttonVariants({ variant: "outline", size: "action" }), "rounded-full border-primary bg-primary/10 px-6 font-semibold text-primary hover:bg-primary/15 hover:text-primary dark:bg-primary/10 dark:hover:bg-primary/15")}
              >
                {b.label}
              </a>
            ))}
          </div>
        )}
      </header>

      <p className={`text-lg ${BODY}`}>
        Lance Gonzalez is an AI practitioner and reentry technologist. After roughly two decades on a life sentence, he came
        home in March 2025 and hit the ground running. He&apos;s been a participant, a navigator and now a builder in
        reentry, and Reroute is the tool he wished he&apos;d had.
      </p>

      <section aria-labelledby="creator-road" className="flex flex-col gap-3">
        <h2 id="creator-road" className={H2}>The road home</h2>
        <p className={BODY}>
          Inside, Lance treated every year as preparation: studying, troubleshooting, brainstorming and working through
          ideas with others. He earned multiple degrees across different fields, mentored others, volunteered, and kept a
          clean record when it counted most.
        </p>
        <p className={BODY}>
          At his initial Board of Parole Hearings, he was found suitable and deemed no longer a risk to society, an outcome
          where the stakes are high and the odds are low. A governor&apos;s review, a full-board en banc process and a
          statewide court case affecting many people serving life sentences stood between him and home. Fortunately, he
          cleared every hurdle, and with the district attorney recommending his resentencing, he came home in March 2025.
        </p>
      </section>

      <section aria-labelledby="creator-since" className="flex flex-col gap-3">
        <h2 id="creator-since" className={H2}>Since coming home</h2>
        <ul className={`flex list-disc flex-col gap-2 pl-5 ${BODY}`}>
          {SINCE_COMING_HOME.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <p className={BODY}>
          A lifelong student with seven degrees and counting, backed by mentors who help him sharpen every new skill.
        </p>
      </section>

      <section aria-labelledby="creator-next" className="flex flex-col gap-3">
        <h2 id="creator-next" className={H2}>What&apos;s next</h2>
        <p className={BODY}>
          Lance is building at the intersection of tech, reentry and entrepreneurship. He wants to show the creative side of
          AI (video, avatars, storytelling) alongside what&apos;s under the hood: the frameworks and workflows that make it
          work. He wants to bring both to the places that shaped him: community centers, schools, juvenile halls and back
          inside prisons, in person and online. His goal: stability for his family, and a lasting path for the people coming
          home after him.
        </p>
      </section>
    </div>
  );
}
